# dsh-session-nav

Keyboard-first session navigation, workspace picker, zero-mouse input flow, and sidebar tab shortcuts for [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness).

纯键盘会话导航与零鼠标操作增强插件，补齐 DeepSeek Harness 原生缺失的高频快捷键。

## Shortcuts / 快捷键

| Action / 功能 | macOS | Windows / Linux |
| --- | --- | --- |
| Previous / Next session / 切换到上一个 / 下一个会话 | `Cmd + Option + ↑ / ↓` | `Ctrl + Alt + ↑ / ↓` |
| Previous / Next workspace / 跨工作区跳转（首个会话） | `Cmd + Option + Shift + ↑ / ↓` | `Ctrl + Alt + Shift + ↑ / ↓` |
| Back to previous visited session / 跳回上一个访问的会话（`cd -`） | `Cmd + Option + ←` | `Ctrl + Alt + ←` |
| Jump to session 1–9 / 直达左侧第 1–9 个会话 | `Cmd + Option + 1`–`9` | `Ctrl + Alt + 1`–`9` |
| Jump to next pending / unread session / 跳到下一个待处理或未读会话 | `Cmd + Option + U` | `Ctrl + Alt + U` |
| Pin / Unpin current session / 置顶或取消置顶当前会话 | `Cmd + Option + P` | `Ctrl + Alt + P` |
| Previous / Next conversation view tab / 切换顶栏视图标签（对话/轨迹/上下文等） | `Cmd + Shift + [ / ]` 或 `Ctrl + Tab` | `Ctrl + Shift + [ / ]` 或 `Ctrl + Tab` |
| Previous / Next right-sidebar tab / 切换右侧栏相邻标签页 | `Cmd + Option + [ / ]` | `Ctrl + Alt + [ / ]` |
| New session in chosen workspace / 选择工作区新建会话 | `Cmd + Option + N` | `Ctrl + Alt + N` |
| Focus chat composer / 一键聚焦底部聊天输入框 | `Cmd + L` | `Ctrl + L` |
| Copy last assistant reply / 一键复制最后一条助手回复 | `Cmd + Shift + C` | `Ctrl + Shift + C` |

- **Workspace-grouped sidebar order / 匹配工作区分组视图顺序**：Follows the default by-workspace sidebar order (workspace order, pinned sessions first, then most recently updated by `updatedAt`). Automatically skips archived, blank, and subagent sessions.
- **Instant response / 零延迟切换**：Single presses switch synchronously with zero debounce; holding `↑ / ↓` previews the target session in a lightweight top HUD and commits on key release.
- **Attention-first unread jump / 待处理优先跳转**：`Cmd/Ctrl + Alt + U` jumps first to sessions awaiting user interaction (approvals/questions), then to completed unread or failed sessions.
- **Zero-mouse input flow / 零鼠标输入流**：`Cmd/Ctrl + L` returns to the conversation and focuses the composer at the end of any draft; `Cmd/Ctrl + Shift + C` copies the latest assistant reply's Markdown text when no text is selected (preserves native copy when text is selected).
- **Pin & right-sidebar tabs / 置顶与右侧栏标签页**：`Cmd/Ctrl + Alt + P` pins or unpins the active session; `Cmd/Ctrl + Alt + [ / ]` cycles through open tabs in the right sidebar.
- **Keyboard-first workspace picker / 纯键盘工作区选择器**：Filter workspaces by name or path, move with `↑/↓` (or `Ctrl+N`/`Ctrl+P`), or press `1`–`9` (when the search box is empty) to immediately open a new session in that workspace.
- **Zero dependencies / 零外部依赖**：Pure ES modules, no build step required, inherits DSH theme tokens (`--dsw-*`).

## Install / 安装

### In DSH Desktop / Web GUI

Open **Plugins → Add plugin**, paste the release tarball URL below, click **Install**, then **Enable**, and reload when prompted (or refresh the browser tab in `dsh web`):

```text
https://github.com/hapi666/dsh-session-nav/releases/download/v0.5.1/dsh-session-nav-0.5.1.tgz
```

### CLI (`dsh web`)

```sh
dsh plugin --profile web add https://github.com/hapi666/dsh-session-nav/releases/download/v0.5.1/dsh-session-nav-0.5.1.tgz
```

Or install directly from GitHub:

```sh
dsh plugin --profile web add github:hapi666/dsh-session-nav
```

## License

MIT
