# dsh-session-nav

Keyboard-first session navigation and quick workspace session picker for [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness).

纯键盘会话导航插件，用于在 DeepSeek Harness 左侧会话列表间快速上下切换，以及一键选择任意工作区新建会话。

## Features / 功能

| Action / 功能 | macOS | Windows / Linux |
| --- | --- | --- |
| Previous session / 切换到上一个会话 | `Cmd + Option + ↑` | `Ctrl + Alt + ↑` |
| Next session / 切换到下一个会话 | `Cmd + Option + ↓` | `Ctrl + Alt + ↓` |
| New session in chosen workspace / 选择工作区新建会话 | `Cmd + Option + N` | `Ctrl + Alt + N` |

- **Strict sidebar order / 严格匹配左侧栏顺序**：Follows workspace order, pinned sessions first, then most recently updated (`updatedAt` descending). Automatically skips archived, blank, and subagent sessions.
- **Instant response / 零延迟切换**：Single presses switch synchronously with zero debounce; holding the key down previews the target session in a lightweight top HUD and commits on key release.
- **Keyboard-first workspace picker / 纯键盘工作区选择器**：Filter workspaces by name or path, move with `↑/↓` (or `Ctrl+N`/`Ctrl+P`), or press `1`–`9` to immediately open a new session in that workspace.
- **Zero dependencies / 零外部依赖**：Pure ES modules, no build step required, inherits DSH theme tokens (`--dsw-*`).

## Install / 安装

### In DSH Desktop / Web GUI

Open **Plugins → Add plugin**, enter `dsh-session-nav`, click **Install**, then **Enable**, and refresh the page (`Cmd + R` / `Ctrl + R`).

### CLI (`dsh web`)

```sh
dsh plugin --profile web add dsh-session-nav
```

## License

MIT
