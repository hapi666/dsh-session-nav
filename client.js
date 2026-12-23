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
        }
      : {
          ungrouped: 'Ungrouped',
          untitled: 'New session',
          placeholder: 'New session in workspace (↑/↓ select · 1-9 quick pick · Enter create · Esc close)',
          empty: 'No matching workspaces',
        };

    function hasPrimaryAlt(e) {
      return isMac
        ? (e.metaKey && e.altKey && !e.shiftKey && !e.ctrlKey)
        : (e.ctrlKey && e.altKey && !e.shiftKey && !e.metaKey);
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

      const pushIfValid = (id, wsTitle) => {
        if (!id || seen.has(id) || archived.has(id)) return;
        const row = byId[id];
        if (!row) return;
        if (row.blank && id !== currentId) return;
        if (row.parentSessionId || row.subagent) return;
        if (typeof ctx.sessions.subagentAddress === 'function' && ctx.sessions.subagentAddress(id)) return;
        seen.add(id);
        ordered.push(id);
        wsNameBySession.set(id, wsTitle || text.ungrouped);
      };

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

      for (const ws of wsSnap.items || []) {
        const wsTitle = ws.title || ws.path || '';
        for (const id of orderAccount(ws.sessionIds || [])) pushIfValid(id, wsTitle);
      }

      const ungrouped = (sessSnap.ids || []).filter((id) => !seen.has(id));
      for (const id of orderAccount(ungrouped)) {
        pushIfValid(id, text.ungrouped);
      }

      return { ordered, currentId, byId, wsNameBySession };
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
        let hudState = null;
        let pendingTargetId = null;
        const listeners = new Set();
        const notify = () => {
          for (const fn of listeners) fn();
        };
        const setPickerOpen = (next) => {
          if (pickerOpen === next) return;
          pickerOpen = next;
          notify();
        };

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
          hudState = {
            title: (row && row.title && row.title.trim()) || text.untitled,
            workspace: wsNameBySession.get(targetId) || '',
            index: nextIdx + 1,
            total: ordered.length,
          };
          notify();
        };

        ctx.effect(() => {
          const onKeyDown = (e) => {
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
            } else if (e.code === 'KeyN' && !e.repeat) {
              e.preventDefault();
              e.stopPropagation();
              setPickerOpen(!pickerOpen);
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
          };
        }, 'dsh-session-nav: keydown');

        function SessionNavOverlay() {
          const state = React.useSyncExternalStore(
            (cb) => {
              listeners.add(cb);
              return () => listeners.delete(cb);
            },
            () => (pickerOpen ? 'picker' : hudState ? `hud:${hudState.index}:${hudState.title}` : 'idle'),
          );
          const [query, setQuery] = React.useState('');
          const [activeIdx, setActiveIdx] = React.useState(0);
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
            if (!pickerOpen) return;
            setQuery('');
            const curWsId = getCurrentWorkspaceId(ctx);
            const all = wsSnap.items || [];
            const idx = curWsId ? all.findIndex((w) => w.workspaceId === curWsId) : 0;
            setActiveIdx(idx >= 0 ? idx : 0);
            const timer = setTimeout(() => {
              if (inputRef.current) inputRef.current.focus();
            }, 0);
            return () => clearTimeout(timer);
          }, [state === 'picker']);

          React.useEffect(() => {
            if (activeIdx >= items.length) {
              setActiveIdx(Math.max(0, items.length - 1));
            }
          }, [items.length, activeIdx]);

          if (pickerOpen) {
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

          if (hudState) {
            return h(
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
                `${hudState.index}/${hudState.total}`,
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
            );
          }

          return null;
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
