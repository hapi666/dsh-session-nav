window.__ModuleLoader__.load({
  id: 'dsh-session-nav',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const isMac = typeof navigator !== 'undefined'
      && /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent || '');
    const isZh = typeof navigator !== 'undefined'
      && /^zh/i.test(navigator.language || '');

    const text = isZh
      ? {
          ungrouped: '未分组',
          untitled: '新会话',
          placeholder: '选择工作区新建会话（↑/↓ 选择 · 1-9 秒选 · Enter 新建 · Esc 取消）',
          empty: '没有匹配的工作区',
          noUnread: '暂无未读或待处理会话',
          noPrev: '暂无上一个访问的会话',
          copied: '已复制最后一条助手回复',
          noReply: '当前会话暂无可复制的助手回复',
          copyFailed: '复制失败，请检查剪贴板权限',
          pinned: '已置顶当前会话',
          unpinned: '已取消置顶',
          noRightTabs: '右侧栏暂无可切换的多个标签页',
        }
      : {
          ungrouped: 'Ungrouped',
          untitled: 'New session',
          placeholder: 'New session in workspace (↑/↓ select · 1-9 quick pick · Enter create · Esc close)',
          empty: 'No matching workspaces',
          noUnread: 'No unread or pending sessions',
          noPrev: 'No previous session in history',
          copied: 'Copied last assistant reply',
          noReply: 'No assistant reply to copy in this session',
          copyFailed: 'Failed to copy to clipboard',
          pinned: 'Pinned session',
          unpinned: 'Unpinned session',
          noRightTabs: 'No multiple tabs in right sidebar',
        };

    function hasPrimaryAlt(e) {
      return isMac
        ? (e.metaKey && e.altKey && !e.shiftKey && !e.ctrlKey)
        : (e.ctrlKey && e.altKey && !e.shiftKey && !e.metaKey);
    }

    function hasPrimaryAltShift(e) {
      return isMac
        ? (e.metaKey && e.altKey && e.shiftKey && !e.ctrlKey)
        : (e.ctrlKey && e.altKey && e.shiftKey && !e.metaKey);
    }

    function hasPrimaryOnly(e) {
      return isMac
        ? (e.metaKey && !e.altKey && !e.shiftKey && !e.ctrlKey)
        : (e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey);
    }

    function hasPrimaryShift(e) {
      return isMac
        ? (e.metaKey && e.shiftKey && !e.altKey && !e.ctrlKey)
        : (e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey);
    }

    function getCurrentSessionId(ctx) {
      const byId = ctx.sessions.list.getSnapshot().byId || {};
      for (const row of Object.values(byId)) {
        if (row && row.retainedBy && (row.retainedBy.mainView || 0) > 0) {
          return row.id;
        }
      }
      return null;
    }

    function getOrderedSessions(ctx) {
      const wsSnap = ctx.workspaces.list.getSnapshot();
      const sessSnap = ctx.sessions.list.getSnapshot();
      const byId = sessSnap.byId || {};
      const archived = new Set(wsSnap.archivedSessionIds || []);
      const currentId = getCurrentSessionId(ctx);
      const seen = new Set();
      const ordered = [];
      const wsNameBySession = new Map();
      const wsKeyBySession = new Map();
      const workspaceGroups = []; // [{ key, title, ids }]

      const byRecency = (ids) => ids
        .filter((id) => byId[id])
        .sort((a, b) => {
          const ra = byId[a].updatedAt || 0;
          const rb = byId[b].updatedAt || 0;
          if (ra !== rb) return rb - ra;
          return a < b ? -1 : 1;
        });

      const pinnedOrder = wsSnap.pinnedSessionIds || [];
      const orderAccount = (ids) => {
        const set = new Set(ids);
        const pins = pinnedOrder.filter((id) => set.has(id));
        const pinSet = new Set(pins);
        const rest = byRecency(ids.filter((id) => !pinSet.has(id)));
        return [...pins, ...rest];
      };

      const collectGroup = (groupKey, groupTitle, rawIds) => {
        const groupIds = [];
        for (const id of orderAccount(rawIds)) {
          if (!id || seen.has(id) || archived.has(id)) continue;
          const row = byId[id];
          if (!row) continue;
          if (row.blank && id !== currentId) continue;
          if (row.parentSessionId || row.subagent) continue;
          if (typeof ctx.sessions.subagentAddress === 'function' && ctx.sessions.subagentAddress(id)) continue;
          seen.add(id);
          ordered.push(id);
          groupIds.push(id);
          wsNameBySession.set(id, groupTitle);
          wsKeyBySession.set(id, groupKey);
        }
        if (groupIds.length > 0) {
          workspaceGroups.push({ key: groupKey, title: groupTitle, ids: groupIds });
        }
      };

      for (const ws of wsSnap.items || []) {
        collectGroup(ws.workspaceId, ws.title || ws.path || '', ws.sessionIds || []);
      }

      const ungrouped = (sessSnap.ids || []).filter((id) => !seen.has(id));
      collectGroup('__ungrouped__', text.ungrouped, ungrouped);

      return { ordered, currentId, byId, wsNameBySession, wsKeyBySession, workspaceGroups };
    }

    function getCurrentWorkspaceId(ctx) {
      const currentId = getCurrentSessionId(ctx);
      if (!currentId) return null;
      const wsSnap = ctx.workspaces.list.getSnapshot();
      for (const ws of wsSnap.items || []) {
        if ((ws.sessionIds || []).includes(currentId)) {
          return ws.workspaceId;
        }
      }
      return null;
    }

    return {
      inject: ['slots', 'sessions', 'workspaces', 'uiWorkspace'],
      apply(ctx) {
        let pickerOpen = false;
        let hudState = null; // { badge, workspace, title }
        let hudTimer = null;
        let pendingTargetId = null;
        let latestStatusMap = null;

        // Track MRU (most recently visited) sessions for instant back-and-forth switching.
        let lastActiveId = getCurrentSessionId(ctx);
        let prevActiveId = null;

        const listeners = new Set();
        const notify = () => {
          for (const fn of listeners) fn();
        };
        const setPickerOpen = (next) => {
          if (pickerOpen === next) return;
          pickerOpen = next;
          notify();
        };

        const flashHud = (badge, workspace, title, durationMs = 1100) => {
          if (hudTimer !== null) {
            clearTimeout(hudTimer);
            hudTimer = null;
          }
          hudState = { badge, workspace, title };
          notify();
          if (durationMs > 0) {
            hudTimer = setTimeout(() => {
              hudState = null;
              hudTimer = null;
              notify();
            }, durationMs);
          }
        };

        ctx.effect(() => {
          return ctx.sessions.list.subscribe(() => {
            const byId = ctx.sessions.list.getSnapshot().byId || {};
            if (lastActiveId && byId[lastActiveId] && byId[lastActiveId].retainedBy && (byId[lastActiveId].retainedBy.mainView || 0) > 0) {
              return;
            }
            const cur = getCurrentSessionId(ctx);
            if (cur && cur !== lastActiveId) {
              if (lastActiveId) prevActiveId = lastActiveId;
              lastActiveId = cur;
            }
          });
        }, 'dsh-session-nav: mru-tracker');

        const commitPending = () => {
          if (!pendingTargetId) return;
          const targetId = pendingTargetId;
          pendingTargetId = null;
          hudState = null;
          notify();
          ctx.uiWorkspace.openSession(targetId);
        };

        const switchSession = (delta, isRepeat) => {
          const { ordered, currentId, byId, wsNameBySession } = getOrderedSessions(ctx);
          if (ordered.length === 0) return;
          const baseId = pendingTargetId && ordered.includes(pendingTargetId) ? pendingTargetId : currentId;
          const idx = baseId ? ordered.indexOf(baseId) : -1;
          const nextIdx = idx === -1
            ? (delta > 0 ? 0 : ordered.length - 1)
            : (idx + delta + ordered.length) % ordered.length;
          const targetId = ordered[nextIdx];

          if (!isRepeat) {
            pendingTargetId = null;
            if (hudState !== null) {
              hudState = null;
              notify();
            }
            ctx.uiWorkspace.openSession(targetId);
            return;
          }

          const row = byId[targetId];
          pendingTargetId = targetId;
          flashHud(
            `${nextIdx + 1}/${ordered.length}`,
            wsNameBySession.get(targetId) || '',
            (row && row.title && row.title.trim()) || text.untitled,
            0,
          );
        };

        const switchWorkspaceGroup = (delta) => {
          const { currentId, wsKeyBySession, workspaceGroups } = getOrderedSessions(ctx);
          if (workspaceGroups.length === 0) return;
          const curKey = currentId ? wsKeyBySession.get(currentId) : null;
          const curGroupIdx = curKey ? workspaceGroups.findIndex((g) => g.key === curKey) : -1;
          const nextGroupIdx = curGroupIdx === -1
            ? (delta > 0 ? 0 : workspaceGroups.length - 1)
            : (curGroupIdx + delta + workspaceGroups.length) % workspaceGroups.length;
          const targetGroup = workspaceGroups[nextGroupIdx];
          if (targetGroup && targetGroup.ids.length > 0) {
            ctx.uiWorkspace.openSession(targetGroup.ids[0]);
          }
        };

        const switchToPreviousVisited = () => {
          const { ordered, currentId } = getOrderedSessions(ctx);
          if (prevActiveId && prevActiveId !== currentId && ordered.includes(prevActiveId)) {
            ctx.uiWorkspace.openSession(prevActiveId);
            return;
          }
          flashHud('←', '', text.noPrev, 1000);
        };

        const switchToIndex = (zeroBasedIndex) => {
          const { ordered } = getOrderedSessions(ctx);
          if (zeroBasedIndex >= 0 && zeroBasedIndex < ordered.length) {
            ctx.uiWorkspace.openSession(ordered[zeroBasedIndex]);
          }
        };

        const switchToNextUnread = () => {
          const { ordered, currentId } = getOrderedSessions(ctx);
          if (!latestStatusMap || ordered.length === 0) {
            flashHud('●', '', text.noUnread, 1000);
            return;
          }
          const getStatus = (id) => (typeof latestStatusMap.get === 'function' ? latestStatusMap.get(id) : latestStatusMap[id]);
          const curIdx = currentId ? ordered.indexOf(currentId) : -1;
          const rotated = curIdx >= 0
            ? [...ordered.slice(curIdx + 1), ...ordered.slice(0, curIdx)]
            : ordered;

          const pending = rotated.find((id) => {
            const st = getStatus(id);
            return st && st.pendingInteraction !== undefined;
          });
          if (pending) {
            ctx.uiWorkspace.openSession(pending);
            return;
          }

          const unread = rotated.find((id) => {
            const st = getStatus(id);
            return st && (st.completionUnread === true || st.completionFailed === true);
          });
          if (unread) {
            ctx.uiWorkspace.openSession(unread);
            return;
          }

          flashHud('✓', '', text.noUnread, 1000);
        };

        const focusComposer = () => {
          if (pickerOpen) setPickerOpen(false);
          const layout = ctx.get ? ctx.get('layout') : ctx.layout;
          if (layout && typeof layout.selectPanel === 'function') {
            layout.selectPanel(null);
          }
          const tryFocus = () => {
            const el = document.querySelector('[data-composer-input][contenteditable="true"]')
              || document.querySelector('[data-composer-input]');
            if (!el || typeof el.focus !== 'function') return false;
            try {
              if (typeof window.focus === 'function') window.focus();
              if (document.activeElement && document.activeElement !== el && typeof document.activeElement.blur === 'function') {
                document.activeElement.blur();
              }
            } catch {}
            el.focus();
            try {
              const sel = window.getSelection();
              if (sel) {
                const range = document.createRange();
                range.selectNodeContents(el);
                range.collapse(false);
                sel.removeAllRanges();
                sel.addRange(range);
              }
            } catch {}
            return document.activeElement === el || el.contains(document.activeElement);
          };
          if (!tryFocus()) {
            setTimeout(tryFocus, 40);
          }
        };

        const copyLastAssistantReply = () => {
          const currentId = getCurrentSessionId(ctx);
          if (!currentId || typeof ctx.sessions.binding !== 'function') {
            flashHud('!', '', text.noReply, 1100);
            return;
          }
          const binding = ctx.sessions.binding(currentId);
          const entries = binding && binding.eventSource && binding.eventSource.getSnapshot
            ? (binding.eventSource.getSnapshot().entries || [])
            : [];
          let replyText = '';
          for (let i = entries.length - 1; i >= 0; i--) {
            const item = entries[i];
            const ev = item && item.event;
            if (!ev || ev.type !== 'assistant/message') continue;
            const content = ev.data && ev.data.message && ev.data.message.content;
            if (!Array.isArray(content)) continue;
            const joined = content
              .filter((b) => b && b.type === 'text' && typeof b.text === 'string')
              .map((b) => b.text)
              .join('')
              .trim();
            if (joined) {
              replyText = joined;
              break;
            }
          }
          if (!replyText) {
            flashHud('!', '', text.noReply, 1100);
            return;
          }
          if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            navigator.clipboard.writeText(replyText).then(
              () => flashHud('✓', '', text.copied, 1100),
              () => flashHud('!', '', text.copyFailed, 1300),
            );
          } else {
            flashHud('!', '', text.copyFailed, 1300);
          }
        };

        const togglePinCurrentSession = () => {
          const currentId = getCurrentSessionId(ctx);
          if (!currentId) return;
          const pinnedIds = ctx.workspaces.list.getSnapshot().pinnedSessionIds || [];
          const isPinned = pinnedIds.includes(currentId);
          if (isPinned && typeof ctx.workspaces.unpinSession === 'function') {
            Promise.resolve(ctx.workspaces.unpinSession(currentId)).then(
              () => flashHud('✓', '', text.unpinned, 1000),
              () => {},
            );
          } else if (!isPinned && typeof ctx.workspaces.pinSession === 'function') {
            Promise.resolve(ctx.workspaces.pinSession(currentId)).then(
              () => flashHud('★', '', text.pinned, 1000),
              () => {},
            );
          }
        };

        const switchRightSidebarTab = (delta) => {
          const panes = Array.from(document.querySelectorAll('[data-dockkit-pane]'));
          let targetTabs = null;
          for (const pane of panes) {
            const tabs = Array.from(pane.querySelectorAll('[role="tab"]')).filter((el) => el.offsetParent !== null);
            if (tabs.length >= 2) {
              if (pane.contains(document.activeElement)) {
                targetTabs = tabs;
                break;
              }
              if (!targetTabs) targetTabs = tabs;
            }
          }
          if (!targetTabs || targetTabs.length < 2) {
            flashHud('·', '', text.noRightTabs, 900);
            return;
          }
          const curIdx = targetTabs.findIndex((el) => el.getAttribute('aria-selected') === 'true');
          const nextIdx = curIdx === -1
            ? (delta > 0 ? 0 : targetTabs.length - 1)
            : (curIdx + delta + targetTabs.length) % targetTabs.length;
          targetTabs[nextIdx].click();
        };

        const switchConversationViewTab = (delta) => {
          const strip = document.querySelector('[data-conversation-tabs]');
          if (!strip) return;
          const tabs = Array.from(strip.querySelectorAll('[role="tab"]')).filter((el) => el.offsetParent !== null);
          if (tabs.length < 2) return;
          const curIdx = tabs.findIndex((el) => el.getAttribute('aria-selected') === 'true');
          const nextIdx = curIdx === -1
            ? (delta > 0 ? 0 : tabs.length - 1)
            : (curIdx + delta + tabs.length) % tabs.length;
          tabs[nextIdx].click();
        };

        ctx.effect(() => {
          const onKeyDown = (e) => {
            if (hasPrimaryOnly(e) && e.code === 'KeyL' && !e.repeat) {
              e.preventDefault();
              e.stopPropagation();
              focusComposer();
              return;
            }

            if (hasPrimaryShift(e) && e.code === 'KeyC' && !e.repeat) {
              if (pickerOpen) return;
              const selected = window.getSelection ? window.getSelection().toString() : '';
              if (selected && selected.length > 0) return;
              e.preventDefault();
              e.stopPropagation();
              copyLastAssistantReply();
              return;
            }

            if (hasPrimaryShift(e) && (e.code === 'BracketLeft' || e.code === 'BracketRight') && !e.repeat) {
              if (pickerOpen) return;
              e.preventDefault();
              e.stopPropagation();
              switchConversationViewTab(e.code === 'BracketLeft' ? -1 : 1);
              return;
            }

            if (e.ctrlKey && !e.metaKey && !e.altKey && e.code === 'Tab' && !e.repeat) {
              if (pickerOpen) return;
              e.preventDefault();
              e.stopPropagation();
              switchConversationViewTab(e.shiftKey ? -1 : 1);
              return;
            }

            if (hasPrimaryAltShift(e)) {
              if (pickerOpen) return;
              if (e.code === 'ArrowUp' && !e.repeat) {
                e.preventDefault();
                e.stopPropagation();
                switchWorkspaceGroup(-1);
              } else if (e.code === 'ArrowDown' && !e.repeat) {
                e.preventDefault();
                e.stopPropagation();
                switchWorkspaceGroup(1);
              }
              return;
            }

            if (!hasPrimaryAlt(e)) return;
            if (pickerOpen && e.code !== 'KeyN') return;

            if (e.code === 'ArrowUp') {
              e.preventDefault();
              e.stopPropagation();
              switchSession(-1, e.repeat);
            } else if (e.code === 'ArrowDown') {
              e.preventDefault();
              e.stopPropagation();
              switchSession(1, e.repeat);
            } else if (e.code === 'ArrowLeft' && !e.repeat) {
              e.preventDefault();
              e.stopPropagation();
              switchToPreviousVisited();
            } else if (e.code === 'KeyU' && !e.repeat) {
              e.preventDefault();
              e.stopPropagation();
              switchToNextUnread();
            } else if (e.code === 'KeyP' && !e.repeat) {
              e.preventDefault();
              e.stopPropagation();
              togglePinCurrentSession();
            } else if (e.code === 'BracketLeft' && !e.repeat) {
              e.preventDefault();
              e.stopPropagation();
              switchRightSidebarTab(-1);
            } else if (e.code === 'BracketRight' && !e.repeat) {
              e.preventDefault();
              e.stopPropagation();
              switchRightSidebarTab(1);
            } else if (e.code === 'KeyN' && !e.repeat) {
              e.preventDefault();
              e.stopPropagation();
              setPickerOpen(!pickerOpen);
            } else if (!e.repeat && /^Digit[1-9]$/.test(e.code)) {
              e.preventDefault();
              e.stopPropagation();
              switchToIndex(parseInt(e.code.slice(5), 10) - 1);
            }
          };
          const onKeyUp = (e) => {
            if (
              pendingTargetId
              && (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.key === 'Meta' || e.key === 'Control' || e.key === 'Alt')
            ) {
              commitPending();
            }
          };
          const onBlur = () => commitPending();
          window.addEventListener('keydown', onKeyDown, true);
          window.addEventListener('keyup', onKeyUp, true);
          window.addEventListener('blur', onBlur);
          return () => {
            window.removeEventListener('keydown', onKeyDown, true);
            window.removeEventListener('keyup', onKeyUp, true);
            window.removeEventListener('blur', onBlur);
            if (hudTimer !== null) {
              clearTimeout(hudTimer);
              hudTimer = null;
            }
          };
        }, 'dsh-session-nav: keydown');

        // Register Cmd/Ctrl+L with DSH Desktop's native shortcuts service so it works even
        // when focus is inside a right-sidebar <webview>, <iframe>, or terminal panel.
        ctx.inject(['shortcuts'], (scope) => {
          const shortcuts = scope.shortcuts;
          if (!shortcuts || typeof shortcuts.register !== 'function') return;
          scope.effect(() => {
            try {
              return shortcuts.register({
                id: 'session-nav.focus-composer',
                label: () => (isZh ? '聚焦底部聊天输入框' : 'Focus chat composer'),
                aliases: ['focus', 'composer', 'input', 'chat', '输入框', '对话框'],
                defaults: {
                  'desktop:macos': { code: 'KeyL', modifiers: ['meta'] },
                  'desktop:windows': { code: 'KeyL', modifiers: ['control'] },
                  'desktop:linux': { code: 'KeyL', modifiers: ['control'] },
                },
                regions: ['page', 'editable', 'terminal'],
                modals: [],
                resolve: () => ({
                  status: 'handled',
                  run: () => {
                    focusComposer();
                  },
                }),
              });
            } catch (err) {
              console.warn('[dsh-session-nav] native shortcuts.register skipped:', err);
              return () => {};
            }
          }, 'dsh-session-nav: native shortcuts');
        });

        function StatusObserver({ useSessionStatus }) {
          latestStatusMap = useSessionStatus((s) => s);
          return null;
        }

        function WorkspacePickerModal() {
          const [query, setQuery] = React.useState('');
          const [activeIdx, setActiveIdx] = React.useState(() => {
            const curWsId = getCurrentWorkspaceId(ctx);
            const all = ctx.workspaces.list.getSnapshot().items || [];
            const idx = curWsId ? all.findIndex((w) => w.workspaceId === curWsId) : 0;
            return idx >= 0 ? idx : 0;
          });
          const inputRef = React.useRef(null);

          const wsSnap = React.useSyncExternalStore(
            (cb) => ctx.workspaces.list.subscribe(cb),
            () => ctx.workspaces.list.getSnapshot(),
          );

          const items = React.useMemo(() => {
            const q = query.trim().toLowerCase();
            const all = wsSnap.items || [];
            if (!q) return all;
            return all.filter((ws) =>
              (ws.title || '').toLowerCase().includes(q)
              || (ws.path || '').toLowerCase().includes(q),
            );
          }, [wsSnap.items, query]);

          React.useEffect(() => {
            const timer = setTimeout(() => {
              if (inputRef.current) inputRef.current.focus();
            }, 0);
            return () => clearTimeout(timer);
          }, []);

          React.useEffect(() => {
            if (activeIdx >= items.length) {
              setActiveIdx(Math.max(0, items.length - 1));
            }
          }, [items.length, activeIdx]);

          const selectWorkspace = (ws) => {
            if (!ws) return;
            setPickerOpen(false);
            ctx.uiWorkspace.startSession(ws.workspaceId);
          };

          const onKeyDown = (e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              setPickerOpen(false);
              return;
            }
            if (e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n')) {
              e.preventDefault();
              setActiveIdx((i) => (items.length ? (i + 1) % items.length : 0));
              return;
            }
            if (e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p')) {
              e.preventDefault();
              setActiveIdx((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
              return;
            }
            if (e.key === 'Enter') {
              e.preventDefault();
              selectWorkspace(items[activeIdx]);
              return;
            }
            if (!query && !e.metaKey && !e.ctrlKey && !e.altKey && e.key >= '1' && e.key <= '9') {
              const numIdx = parseInt(e.key, 10) - 1;
              if (numIdx < items.length) {
                e.preventDefault();
                selectWorkspace(items[numIdx]);
              }
            }
          };

          return h(
            'div',
            {
              onClick: () => setPickerOpen(false),
              style: {
                position: 'fixed',
                inset: 0,
                zIndex: 9999,
                pointerEvents: 'auto',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'center',
                paddingTop: '14vh',
                background: 'rgba(0, 0, 0, 0.42)',
              },
            },
            h(
              'div',
              {
                onClick: (e) => e.stopPropagation(),
                onKeyDown,
                style: {
                  width: 480,
                  maxWidth: '90vw',
                  borderRadius: 12,
                  background: 'var(--dsw-alias-bg-overlay, #1e1e2e)',
                  border: '1px solid var(--dsw-alias-border-l2, rgba(255,255,255,0.14))',
                  boxShadow: '0 16px 48px rgba(0, 0, 0, 0.45)',
                  overflow: 'hidden',
                  color: 'var(--dsw-alias-label-primary, #e2e8f0)',
                },
              },
              h(
                'div',
                {
                  style: {
                    padding: '12px 14px',
                    borderBottom: '1px solid var(--dsw-alias-border-l1, rgba(255,255,255,0.08))',
                  },
                },
                h('input', {
                  ref: inputRef,
                  value: query,
                  onChange: (e) => {
                    setQuery(e.target.value);
                    setActiveIdx(0);
                  },
                  placeholder: text.placeholder,
                  style: {
                    width: '100%',
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: 'var(--dsw-alias-label-primary, #e2e8f0)',
                    fontSize: 14,
                    fontFamily: 'inherit',
                  },
                }),
              ),
              h(
                'div',
                { style: { maxHeight: 340, overflowY: 'auto', padding: '6px' } },
                items.length === 0
                  ? h(
                      'div',
                      {
                        style: {
                          padding: '18px 12px',
                          textAlign: 'center',
                          fontSize: 13,
                          color: 'var(--dsw-alias-label-secondary, #94a3b8)',
                        },
                      },
                      text.empty,
                    )
                  : items.map((ws, i) => {
                      const active = i === activeIdx;
                      return h(
                        'div',
                        {
                          key: ws.workspaceId,
                          onMouseEnter: () => setActiveIdx(i),
                          onClick: () => selectWorkspace(ws),
                          style: {
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            padding: '8px 10px',
                            borderRadius: 8,
                            cursor: 'pointer',
                            background: active ? 'var(--dsw-alias-bg-layer-2, rgba(255,255,255,0.08))' : 'transparent',
                          },
                        },
                        h(
                          'span',
                          {
                            style: {
                              width: 20,
                              height: 20,
                              borderRadius: 5,
                              fontSize: 11,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flex: 'none',
                              border: '1px solid var(--dsw-alias-border-l2, rgba(255,255,255,0.16))',
                              color: active
                                ? 'var(--dsw-alias-label-primary, #e2e8f0)'
                                : 'var(--dsw-alias-label-secondary, #94a3b8)',
                            },
                          },
                          i < 9 ? String(i + 1) : '·',
                        ),
                        h(
                          'div',
                          { style: { minWidth: 0, flex: 1 } },
                          h(
                            'div',
                            {
                              style: {
                                fontSize: 13,
                                fontWeight: active ? 600 : 400,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              },
                            },
                            ws.title || ws.path,
                          ),
                          h(
                            'div',
                            {
                              style: {
                                fontSize: 11,
                                color: 'var(--dsw-alias-label-secondary, #94a3b8)',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              },
                            },
                            ws.path,
                          ),
                        ),
                      );
                    }),
              ),
            ),
          );
        }

        function SessionNavOverlay(props) {
          React.useSyncExternalStore(
            (cb) => {
              listeners.add(cb);
              return () => listeners.delete(cb);
            },
            () => (pickerOpen ? 'picker' : hudState ? `hud:${hudState.badge}:${hudState.title}` : 'idle'),
          );

          const statusNode = props && typeof props.useSessionStatus === 'function'
            ? h(StatusObserver, { useSessionStatus: props.useSessionStatus })
            : null;

          if (pickerOpen) {
            return h(React.Fragment, null, statusNode, h(WorkspacePickerModal, null));
          }

          if (hudState) {
            return h(
              React.Fragment,
              null,
              statusNode,
              h(
                'div',
                {
                  style: {
                    position: 'fixed',
                    top: 14,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    zIndex: 9998,
                    pointerEvents: 'none',
                    padding: '6px 12px',
                    borderRadius: 999,
                    background: 'var(--dsw-alias-bg-overlay, #1e1e2e)',
                    border: '1px solid var(--dsw-alias-border-l2, rgba(255,255,255,0.16))',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    maxWidth: 420,
                    fontSize: 12,
                    color: 'var(--dsw-alias-label-primary, #e2e8f0)',
                  },
                },
                h(
                  'span',
                  { style: { color: 'var(--dsw-alias-label-secondary, #94a3b8)', flex: 'none' } },
                  hudState.badge,
                ),
                hudState.workspace
                  ? h(
                      'span',
                      {
                        style: {
                          color: 'var(--dsw-alias-label-secondary, #94a3b8)',
                          maxWidth: 120,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          flex: 'none',
                        },
                      },
                      hudState.workspace,
                    )
                  : null,
                h(
                  'span',
                  {
                    style: {
                      fontWeight: 500,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    },
                  },
                  hudState.title,
                ),
              ),
            );
          }

          return statusNode;
        }

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'dsh-session-nav-picker',
          order: 50,
        }, SessionNavOverlay));
      },
    };
  },
});
