# dsh-session-nav

Keyboard-first session navigation and quick workspace session picker for [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness).

纯键盘会话导航插件，补齐 DeepSeek Harness 原生缺失的高频会话跳转与工作区新建快捷键。

## Shortcuts / 快捷键

| Action / 功能 | macOS | Windows / Linux |
| --- | --- | --- |
| Previous / Next session / 切换到上一个 / 下一个会话 | `Cmd + Option + ↑ / ↓` | `Ctrl + Alt + ↑ / ↓` |
| Previous / Next workspace / 跨工作区跳转（首个会话） | `Cmd + Option + Shift + ↑ / ↓` | `Ctrl + Alt + Shift + ↑ / ↓` |
| Back to previous visited session / 跳回上一个访问的会话（`cd -`） | `Cmd + Option + ←` | `Ctrl + Alt + ←` |
| Jump to session 1–9 / 直达左侧第 1–9 个会话 | `Cmd + Option + 1`–`9` | `Ctrl + Alt + 1`–`9` |
| Jump to next pending / unread session / 跳到下一个待处理或未读会话 | `Cmd + Option + U` | `Ctrl + Alt + U` |
| New session in chosen workspace / 选择工作区新建会话 | `Cmd + Option + N` | `Ctrl + Alt + N` |

- **Workspace-grouped sidebar order / 匹配工作区分组视图顺序**：Follows the default by-workspace sidebar order (workspace order, pinned sessions first, then most recently updated by `updatedAt`). Automatically skips archived, blank, and subagent sessions.
- **Instant response / 零延迟切换**：Single presses switch synchronously with zero debounce; holding `↑ / ↓` previews the target session in a lightweight top HUD and commits on key release.
- **Attention-first unread jump / 待处理优先跳转**：`Cmd/Ctrl + Alt + U` jumps first to sessions awaiting user interaction (approvals/questions), then to completed unread or failed sessions.
- **Keyboard-first workspace picker / 纯键盘工作区选择器**：Filter workspaces by name or path, move with `↑/↓` (or `Ctrl+N`/`Ctrl+P`), or press `1`–`9` (when the search box is empty) to immediately open a new session in that workspace.
- **Zero dependencies / 零外部依赖**：Pure ES modules, no build step required, inherits DSH theme tokens (`--dsw-*`).

## Install / 安装

### In DSH Desktop / Web GUI

Open **Plugins → Add plugin**, paste the release tarball URL below, click **Install**, then **Enable**, and reload when prompted (or refresh the browser tab in `dsh web`):

```text
https://github.com/hapi666/dsh-session-nav/releases/download/v0.2.0/dsh-session-nav-0.2.0.tgz
```

### CLI (`dsh web`)

```sh
dsh plugin --profile web add https://github.com/hapi666/dsh-session-nav/releases/download/v0.2.0/dsh-session-nav-0.2.0.tgz
```

Or install directly from GitHub:

```sh
dsh plugin --profile web add github:hapi666/dsh-session-nav
```

## License

MIT
