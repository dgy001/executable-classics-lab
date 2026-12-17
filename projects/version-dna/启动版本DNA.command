#!/bin/zsh

set -u

APP_DIRECTORY="${0:A:h}"
cd "$APP_DIRECTORY" || exit 1

show_error() {
  local message="$1"
  print -u2 -- "$message"
  osascript -e "display dialog \"$message\" with title \"版本 DNA\" buttons {\"知道了\"} default button \"知道了\" with icon stop" >/dev/null 2>&1 || true
}

if ! command -v node >/dev/null 2>&1; then
  show_error "这台电脑还没有 Node.js，暂时无法启动。请安装 Node.js 22.13 或更高版本后再双击。"
  exit 1
fi

if ! node -e 'const [major, minor] = process.versions.node.split(".").map(Number); process.exit(major > 22 || (major === 22 && minor >= 13) ? 0 : 1)' >/dev/null 2>&1; then
  show_error "当前 Node.js 版本过低。版本 DNA 需要 Node.js 22.13 或更高版本。"
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  show_error "没有找到 npm，暂时无法准备应用文件。请重新安装 Node.js 后再双击。"
  exit 1
fi

if [[ ! -d node_modules ]]; then
  print -- "首次启动，正在准备应用…"
  if ! npm install; then
    show_error "应用准备失败。请检查网络后重新双击。"
    exit 1
  fi
fi

print -- "正在启动版本 DNA…"
if ! npm run build; then
  show_error "应用构建失败。请把这个窗口中的错误信息交给维护人员。"
  exit 1
fi

exec node scripts/serve.mjs "$@"
