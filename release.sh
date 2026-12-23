#!/usr/bin/env bash
# =============================================================================
# panova-admin/release.sh — Panova 前端独立版本管理与打包脚本
#
# 直接运行即可进入交互式菜单（支持 ↑/↓ 方向键选择，无需记任何参数）：
#   ./release.sh          或   pnpm release
#
# 也支持命令行直跑（便于脚本/CI 调用）：
#   ./release.sh status
#   ./release.sh bump [--bump minor | --version 1.0.0] [--dry-run] [-y]
#   ./release.sh build [--out-dir <DIR>] [--install] [--dry-run] [-y]
#   ./release.sh release [--bump minor | --version 1.0.0] [--out-dir <DIR>] [-y]
# =============================================================================
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEFAULT_OUT_DIR="${REPO_DIR}/build/release"

if [[ -t 1 ]]; then
  C_RESET=$'\033[0m'; C_BOLD=$'\033[1m'; C_DIM=$'\033[2m'
  C_RED=$'\033[31m'; C_GREEN=$'\033[32m'; C_YELLOW=$'\033[33m'
  C_BLUE=$'\033[34m'; C_CYAN=$'\033[36m'
else
  C_RESET=""; C_BOLD=""; C_DIM=""; C_RED=""; C_GREEN=""; C_YELLOW=""; C_BLUE=""; C_CYAN=""
fi

log()  { printf '%s[INFO]%s  %s\n' "${C_BLUE}" "${C_RESET}" "$*"; }
ok()   { printf '%s[OK]%s    %s\n' "${C_GREEN}" "${C_RESET}" "$*"; }
warn() { printf '%s[WARN]%s  %s\n' "${C_YELLOW}" "${C_RESET}" "$*" >&2; }
err()  { printf '%s[ERROR]%s %s\n' "${C_RED}" "${C_RESET}" "$*" >&2; exit 1; }
hr()   { printf '%s────────────────────────────────────────────────────────────%s\n' "${C_DIM}" "${C_RESET}"; }

usage() {
  cat <<'EOF'
Panova Admin（管理端）发布管理

用法:
  ./release.sh                  打开发布菜单
  pnpm release                  打开发布菜单
  ./release.sh status           查看当前版本及各子包版本一致性
  ./release.sh bump [选项]      仅修改版本号（同步更新根包、apps/*、packages/*、plugins/* 及 @panova/* peerDependencies）
  ./release.sh build [选项]     构建当前版本，输出 dist/ 和 panova-admin-<version>.zip
  ./release.sh release [选项]   更新版本号并构建

选项:
  -v, --version <VER>   直接指定目标版本号（如 1.0.0、1.1.0、1.0.0-alpha.2）
  -b, --bump <TYPE>     自动递增版本（major/minor/patch/prerelease/release/alpha/beta/rc/premajor/preminor/prepatch）
  -d, --out-dir <DIR>   指定 dist/ 和 ZIP 的输出目录（默认: panova-admin/build/release）
      --install         打包前执行 pnpm install --frozen-lockfile
      --dry-run         仅预览将修改的文件或执行的步骤，不实际落盘
  -y, --yes             跳过交互确认
  -h, --help            显示帮助信息
EOF
}

require_python3() {
  command -v python3 >/dev/null 2>&1 || err "未找到 python3，请先安装 Python 3"
}

# 交互式列表选择器：支持 ↑/↓ 方向键 + 回车、直接按数字键，非 TTY 自动退化为数字输入
select_menu() {
  local title="$1"
  shift
  python3 -c '
import os
import select
import sys

title = sys.argv[1]
raw_items = sys.argv[2:]
items = []
for raw in raw_items:
    if "|" in raw:
        val, label = raw.split("|", 1)
    else:
        val, label = raw, raw
    items.append((val, label))

use_tty = sys.stdin.isatty() and sys.stderr.isatty()

can_go_back = any(value == "back" for value, _ in items)
hint = "，Esc 返回" if can_go_back else ""

if not use_tty:
    sys.stderr.write(f"\n{title}\n")
    for idx, (_, label) in enumerate(items, 1):
        sys.stderr.write(f"  {idx}) {label}\n")
    while True:
        sys.stderr.write(f"请选择 [1-{len(items)}] (默认 1): ")
        sys.stderr.flush()
        buf = bytearray()
        while True:
            b = os.read(0, 1)
            if not b or b == b"\n":
                break
            buf.extend(b)
        if not buf and not b:
            sys.exit(130)
        choice = buf.decode("utf-8", errors="ignore").strip() or "1"
        if choice.lower() == "q":
            sys.exit(130)
        if items[0][0] == "run" and choice.lower() in ("y", "yes", "n", "no"):
            print("run" if choice.lower().startswith("y") else "quit")
            sys.exit(0)
        if can_go_back and choice.lower() == "b":
            print("back")
            sys.exit(0)
        if choice.isdigit() and 1 <= int(choice) <= len(items):
            print(items[int(choice) - 1][0])
            sys.exit(0)
        sys.stderr.write(f"无效选项: {choice}，请重新输入\n")

import termios
import tty

RESET = "\033[0m"
BOLD = "\033[1m"
DIM = "\033[2m"
CYAN = "\033[36m"

idx = 0
total = len(items)
rendered = 0


def render():
    global rendered
    if rendered:
        sys.stderr.write(f"\033[{rendered}A")
    lines = [
        f"{BOLD}{title}{RESET} {DIM}(↑/↓ 选择，回车确认{hint}，q 退出){RESET}"
    ]
    for i, (_, label) in enumerate(items):
        num = f"{i + 1})"
        if i == idx:
            lines.append(f"  {CYAN}{BOLD}❯ {num} {label}{RESET}")
        else:
            lines.append(f"    {DIM}{num}{RESET} {label}")
    for line in lines:
        sys.stderr.write(f"\033[2K\r{line}\n")
    sys.stderr.flush()
    rendered = len(lines)


fd = sys.stdin.fileno()
old_settings = termios.tcgetattr(fd)
sys.stderr.write("\033[?25l")
try:
    tty.setcbreak(fd)
    render()
    while True:
        ch = os.read(fd, 1).decode("ascii", errors="ignore")
        if ch in ("\r", "\n"):
            chosen = items[idx][0]
            break
        if ch in ("\x03", "\x04", "q", "Q"):
            sys.exit(130)
        if ch == "\x1b":
            if not select.select([fd], [], [], 0.12)[0]:
                if can_go_back:
                    chosen = "back"
                    break
                sys.exit(130)
            nxt = os.read(fd, 1).decode("ascii", errors="ignore")
            if nxt in ("[", "O"):
                code = os.read(fd, 1).decode("ascii", errors="ignore")
                if code == "A":
                    idx = (idx - 1) % total
                    render()
                elif code == "B":
                    idx = (idx + 1) % total
                    render()
            else:
                sys.exit(130)
        elif ch in ("k", "K"):
            idx = (idx - 1) % total
            render()
        elif ch in ("j", "J"):
            idx = (idx + 1) % total
            render()
        elif ch.isdigit():
            n = int(ch)
            if 1 <= n <= total:
                idx = n - 1
                render()
                chosen = items[idx][0]
                break
except KeyboardInterrupt:
    sys.exit(130)
finally:
    termios.tcsetattr(fd, termios.TCSADRAIN, old_settings)
    sys.stderr.write("\033[?25h")
    sys.stderr.flush()

print(chosen)
' "$title" "$@"
}

run_py() {
  python3 - "$REPO_DIR" "$@" <<'PYEOF'
import json
import re
import sys
from pathlib import Path

repo = Path(sys.argv[1])
action = sys.argv[2]

SEMVER_RE = re.compile(
    r"^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)"
    r"(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?"
    r"(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$"
)


def parse_semver(ver: str):
    m = SEMVER_RE.match(ver.strip())
    if not m:
        return None
    return {
        "major": int(m.group(1)),
        "minor": int(m.group(2)),
        "patch": int(m.group(3)),
        "pre": m.group(4),
    }


def compute_bump(current: str, bump_type: str) -> str:
    s = parse_semver(current)
    if not s:
        raise ValueError(f"当前版本号不符合 SemVer 规范: {current}")
    major, minor, patch, pre = s["major"], s["minor"], s["patch"], s["pre"]

    def next_pre_stage(stage: str) -> str:
        order = {"alpha": 1, "beta": 2, "rc": 3}
        if pre:
            parts = pre.split(".")
            cur = parts[0].lower()
            if cur == stage:
                if len(parts) >= 2 and parts[-1].isdigit():
                    parts[-1] = str(int(parts[-1]) + 1)
                    return f"{major}.{minor}.{patch}-" + ".".join(parts)
                return f"{major}.{minor}.{patch}-{pre}.1"
            if cur in order and stage in order and order[stage] > order[cur]:
                return f"{major}.{minor}.{patch}-{stage}.1"
        return f"{major}.{minor}.{patch + 1}-{stage}.1"

    if bump_type == "major":
        return f"{major + 1}.0.0"
    if bump_type == "minor":
        return f"{major}.{minor + 1}.0"
    if bump_type == "patch":
        return f"{major}.{minor}.{patch + 1}"
    if bump_type == "release":
        if not pre:
            raise ValueError(f"当前版本 {current} 已是正式版，无需转正")
        return f"{major}.{minor}.{patch}"
    if bump_type == "prerelease":
        if pre:
            parts = pre.split(".")
            if parts[-1].isdigit():
                parts[-1] = str(int(parts[-1]) + 1)
                return f"{major}.{minor}.{patch}-" + ".".join(parts)
            return f"{major}.{minor}.{patch}-{pre}.1"
        return f"{major}.{minor}.{patch + 1}-alpha.1"
    if bump_type in ("alpha", "beta", "rc"):
        return next_pre_stage(bump_type)
    if bump_type == "premajor":
        return f"{major + 1}.0.0-alpha.1"
    if bump_type == "preminor":
        return f"{major}.{minor + 1}.0-alpha.1"
    if bump_type == "prepatch":
        return f"{major}.{minor}.{patch + 1}-alpha.1"
    raise ValueError(f"不支持的递增类型: {bump_type}")


def package_files():
    files = []
    root_pkg = repo / "package.json"
    if root_pkg.exists():
        files.append(root_pkg)
    for sub in ("apps", "packages", "plugins"):
        sub_dir = repo / sub
        if sub_dir.is_dir():
            files.extend(sorted(sub_dir.glob("*/package.json")))
    return files


def read_ver(path: Path):
    return json.loads(path.read_text(encoding="utf-8")).get("version")


if action == "current":
    ver = read_ver(repo / "package.json")
    if not ver:
        sys.stderr.write("未在 panova-admin/package.json 中找到 version 字段\n")
        sys.exit(1)
    print(ver)

elif action == "status":
    pkgs = package_files()
    vers = [(str(p.relative_to(repo)), read_ver(p)) for p in pkgs]
    uniq = sorted({v for _, v in vers if v})
    print(f"  panova-admin        {vers[0][1] if vers else '(未找到)'}  （共 {len(vers)} 个 package.json）")
    if len(uniq) > 1:
        print("  [警告] 内部子包版本号不一致:")
        for rel, v in vers:
            print(f"    - {rel}: {v}")

elif action == "validate":
    ver = sys.argv[3]
    if not parse_semver(ver):
        sys.stderr.write(f"版本号不合法（需符合 SemVer，如 1.0.0 或 1.0.0-alpha.2）: {ver}\n")
        sys.exit(1)
    print(ver.strip())

elif action == "calc":
    try:
        print(compute_bump(sys.argv[3], sys.argv[4]))
    except ValueError as e:
        sys.stderr.write(f"{e}\n")
        sys.exit(1)

elif action == "candidates":
    cur = sys.argv[3]
    s = parse_semver(cur)
    if not s:
        sys.stderr.write(f"当前版本号不符合 SemVer 规范: {cur}\n")
        sys.exit(1)
    opts = []
    if s["pre"]:
        stage = s["pre"].split(".")[0].lower()
        opts.append((compute_bump(cur, "prerelease"), "递增预发布序号"))
        if stage == "alpha":
            opts.append((compute_bump(cur, "beta"), "切换至 Beta 测试版"))
            opts.append((compute_bump(cur, "rc"), "切换至发布候选版（RC）"))
        elif stage == "beta":
            opts.append((compute_bump(cur, "rc"), "切换至发布候选版（RC）"))
        opts.append((compute_bump(cur, "release"), "将当前预发布版转为正式版"))
        opts.append((compute_bump(cur, "patch"), "递增修订号（patch）"))
        opts.append((compute_bump(cur, "minor"), "递增次版本号（minor）"))
        opts.append((compute_bump(cur, "major"), "递增主版本号（major）"))
    else:
        opts.append((compute_bump(cur, "patch"), "递增修订号（patch）"))
        opts.append((compute_bump(cur, "minor"), "递增次版本号（minor）"))
        opts.append((compute_bump(cur, "major"), "递增主版本号（major）"))
        opts.append((compute_bump(cur, "prepatch"), "下一修订版本的 Alpha 版"))
        opts.append((compute_bump(cur, "preminor"), "下一次版本的 Alpha 版"))
        opts.append((compute_bump(cur, "premajor"), "下一主版本的 Alpha 版"))
    for v, desc in opts:
        print(f"{v}|{v:<16}  {desc}")

elif action == "apply":
    new_ver = sys.argv[3]
    dry_run = sys.argv[4] == "1"
    if not parse_semver(new_ver):
        sys.stderr.write(f"版本号不合法: {new_ver}\n")
        sys.exit(1)

    changed = []
    for pkg in package_files():
        rel = str(pkg.relative_to(repo))
        raw = pkg.read_text(encoding="utf-8")
        data = json.loads(raw)
        notes = []

        old_ver = data.get("version")
        if old_ver != new_ver:
            data["version"] = new_ver
            notes.append(f"version: {old_ver} -> {new_ver}")

        peer_deps = data.get("peerDependencies")
        if isinstance(peer_deps, dict):
            cnt = 0
            for k, spec in list(peer_deps.items()):
                if not k.startswith("@panova/") or not isinstance(spec, str):
                    continue
                if spec.startswith(("workspace:", "catalog:", "file:", "link:")):
                    continue
                prefix = spec[0] if spec.startswith(("^", "~")) else ""
                target = f"{prefix}{new_ver}"
                if spec != target:
                    peer_deps[k] = target
                    cnt += 1
            if cnt:
                notes.append(f"peerDependencies(@panova/* x{cnt}) -> {new_ver}")

        if notes:
            if not dry_run:
                trailing = "\n" if raw.endswith("\n") else ""
                pkg.write_text(json.dumps(data, ensure_ascii=False, indent=2) + trailing, encoding="utf-8")
            changed.append(f"panova-admin/{rel} ({', '.join(notes)})")

    print("NO_CHANGES" if not changed else "\n".join(changed))

else:
    sys.stderr.write(f"未知命令: {action}\n")
    sys.exit(1)
PYEOF
}

ACTION=""
TARGET_VERSION=""
BUMP_TYPE=""
OUT_DIR=""
RUN_INSTALL=0
DRY_RUN=0
ASSUME_YES=0

parse_args() {
  if [[ $# -gt 0 ]]; then
    case "$1" in
      release|bump|version|build|package|status|help)
        ACTION="$1"
        shift
        ;;
      -h|--help)
        usage; exit 0 ;;
    esac
  fi

  while [[ $# -gt 0 ]]; do
    case "$1" in
      -v|--version)
        [[ $# -ge 2 ]] || err "$1 需要指定版本号"
        TARGET_VERSION="$2"; shift 2 ;;
      -b|--bump)
        [[ $# -ge 2 ]] || err "$1 需要指定递增类型"
        BUMP_TYPE="$2"; shift 2 ;;
      -d|--out-dir)
        [[ $# -ge 2 ]] || err "$1 需要指定输出目录"
        OUT_DIR="$2"; shift 2 ;;
      --install)
        RUN_INSTALL=1; shift ;;
      --dry-run)
        DRY_RUN=1; shift ;;
      -y|--yes)
        ASSUME_YES=1; shift ;;
      -h|--help)
        usage; exit 0 ;;
      *)
        err "未知参数: $1（运行 ./release.sh --help 查看用法）" ;;
    esac
  done

  [[ "$ACTION" == "version" ]] && ACTION="bump"
  [[ "$ACTION" == "package" ]] && ACTION="build"
  if [[ "$ACTION" == "help" ]]; then
    usage
    exit 0
  fi
}

confirm() {
  local prompt="$1"
  [[ "$ASSUME_YES" == "1" ]] && return 0
  local ans=""
  printf '%s [Y/n]: ' "$prompt"
  read -r ans || return 1
  [[ -z "$ans" || "$ans" =~ ^[yY]([eE][sS])?$ ]]
}

choose_version_interactive() {
  local cur="$1"
  local items=()
  while IFS= read -r line; do
    [[ -n "$line" ]] && items+=("$line")
  done < <(run_py candidates "$cur")
  items+=("__CUSTOM__|指定版本号" "back|返回上一步")

  local picked custom
  while true; do
    picked="$(select_menu "选择目标版本（当前 ${cur}）" "${items[@]}")" || exit 0
    case "$picked" in
      back) return 1 ;;
      __CUSTOM__)
        while true; do
          printf '输入目标版本号，如 1.0.0-beta.1（留空返回，q 退出）: '
          IFS= read -r custom || exit 0
          [[ -z "$custom" ]] && break
          [[ "$custom" == "q" ]] && exit 0
          if TARGET_VERSION="$(run_py validate "$custom")"; then return 0; fi
        done ;;
      *) TARGET_VERSION="$picked"; return 0 ;;
    esac
  done
}

do_bump() {
  local cur="$1"
  local new_ver="$2"
  hr
  if [[ "$DRY_RUN" == "1" ]]; then
    log "[DRY-RUN] 预览 panova-admin 版本更新: ${cur} -> ${new_ver}"
  else
    log "[panova-admin] 更新版本号: ${cur} -> ${new_ver}"
  fi

  local out=""
  out="$(run_py apply "$new_ver" "$DRY_RUN")"
  if [[ "$out" == "NO_CHANGES" ]]; then
    warn "[panova-admin] 版本号已是 ${new_ver}，无需修改"
  else
    while IFS= read -r line; do
      [[ -n "$line" ]] && printf '  - %s\n' "$line"
    done <<< "$out"
    if [[ "$DRY_RUN" == "1" ]]; then
      ok "[DRY-RUN] panova-admin 版本预览完成，未修改文件"
    else
      ok "[panova-admin] 版本号已更新为 ${new_ver}"
    fi
  fi
}

do_build() {
  local version="$1"
  local out_dir="${OUT_DIR:-${DEFAULT_OUT_DIR}}"
  out_dir="$(python3 -c 'import os, sys; print(os.path.realpath(sys.argv[1]))' "$out_dir")"
  local zip_path="${out_dir}/panova-admin-${version}.zip"
  local build_dist="$(cd "$REPO_DIR" && pwd -P)/dist"
  case "${out_dir}/" in
    "${build_dist}/"*) err "发布目录不能放在构建目录 dist/ 里面" ;;
  esac
  [[ ! -L "${out_dir}/dist" ]] || err "发布目录中的 dist 是符号链接，请选择其他输出目录"

  hr
  log "[panova-admin] 开始构建前端（版本 ${version}）..."
  if [[ "$DRY_RUN" == "1" ]]; then
    [[ "$RUN_INSTALL" == "1" ]] && log "[DRY-RUN] (cd panova-admin && pnpm install --frozen-lockfile)"
    log "[DRY-RUN] (cd panova-admin && pnpm build)"
    log "[DRY-RUN] 保留静态文件目录 ${out_dir}/dist/"
    log "[DRY-RUN] 打包 panova-admin/dist -> ${zip_path}"
    return 0
  fi

  command -v pnpm >/dev/null 2>&1 || err "未找到 pnpm，请先安装 pnpm 12+"
  command -v zip  >/dev/null 2>&1 || err "未找到 zip 命令"
  command -v rsync >/dev/null 2>&1 || err "未找到 rsync，请先安装 rsync"

  mkdir -p "$out_dir"
  (
    cd "$REPO_DIR"
    if [[ "$RUN_INSTALL" == "1" || ! -d "node_modules" ]]; then
      log "[panova-admin] 执行 pnpm install --frozen-lockfile ..."
      pnpm install --frozen-lockfile
    fi
    log "[panova-admin] 执行 pnpm build ..."
    pnpm build

    [[ -d "dist" ]] || err "panova-admin/dist 目录不存在，构建可能未产出文件"
    local staging
    staging="$(mktemp -d "${out_dir}/.panova-admin.XXXXXX")"
    trap 'rm -rf "$staging"' EXIT
    log "[panova-admin] 压缩 dist/ -> $(basename "$zip_path") ..."
    zip -rq "$staging/package.zip" dist -x '*.DS_Store'
    if [[ ! dist -ef "${out_dir}/dist" ]]; then
      rsync -a --delete-after --exclude='*.DS_Store' dist/ "${out_dir}/dist/"
    fi
    mv -f "$staging/package.zip" "$zip_path"
  )
  ok "[panova-admin] 静态文件目录: ${out_dir}/dist/"
  ls -lh "$zip_path"
}

choose_action_interactive() {
  hr
  printf '%sPanova Admin（管理端）发布管理%s\n' "${C_BOLD}${C_CYAN}" "${C_RESET}"
  run_py status
  ACTION="$(select_menu "选择发布操作" \
    "build|构建当前版本" \
    "release|更新版本号并构建" \
    "bump|仅更新版本号" \
    "quit|退出脚本")" || exit 0
}

main() {
  require_python3
  parse_args "$@"

  if [[ "$ACTION" == "status" ]]; then
    run_py status
    return
  fi

  local current_ver requested_version="$TARGET_VERSION"
  current_ver="$(run_py current)"

  local step=version previous="" confirm_label choice
  [[ -z "$ACTION" ]] && step=action
  while true; do
    case "$step" in
      action)
        choose_action_interactive
        [[ "$ACTION" == "quit" ]] && return 0
        previous=action
        step=version ;;
      version)
        TARGET_VERSION="$requested_version"
        if [[ "$ACTION" != "build" && -n "$BUMP_TYPE" ]]; then
          [[ -z "$TARGET_VERSION" ]] || err "--bump 与 --version 不能同时指定"
          TARGET_VERSION="$(run_py calc "$current_ver" "$BUMP_TYPE")"
        elif [[ -n "$TARGET_VERSION" ]]; then
          TARGET_VERSION="$(run_py validate "$TARGET_VERSION")"
        elif [[ "$ACTION" == "build" ]]; then
          TARGET_VERSION="$current_ver"
        else
          if ! choose_version_interactive "$current_ver"; then step=action; continue; fi
          previous=version
        fi
        step=confirm ;;
      confirm)
        hr
        if [[ "$ACTION" == "build" ]]; then
          log "构建版本 ${TARGET_VERSION}"
        else
          log "版本号   ${current_ver} → ${TARGET_VERSION}"
        fi
        if [[ "$ACTION" != "bump" ]]; then
          log "构建产物 dist/ 目录和 ZIP 压缩包"
          log "输出目录 ${OUT_DIR:-${DEFAULT_OUT_DIR}}"
        fi
        case "$ACTION" in
          build) confirm_label="构建 ${TARGET_VERSION}" ;;
          bump) confirm_label="写入版本号 ${TARGET_VERSION}" ;;
          release) confirm_label="写入版本号 ${TARGET_VERSION} 并构建" ;;
        esac
        if [[ "$DRY_RUN" == "0" && "$ASSUME_YES" == "0" ]]; then
          if [[ -n "$previous" ]]; then
            choice="$(select_menu "确认执行" "run|${confirm_label}" "back|返回上一步" "quit|退出脚本")" || return 0
            case "$choice" in
              back) step="$previous"; continue ;;
              quit) return 0 ;;
            esac
          else
            confirm "确认${confirm_label}？" || { log "已取消"; return 0; }
          fi
        fi
        break ;;
    esac
  done

  if [[ "$ACTION" != "build" ]]; then
    do_bump "$current_ver" "$TARGET_VERSION"
  fi
  if [[ "$ACTION" != "bump" ]]; then
    do_build "$TARGET_VERSION"
  fi
}

main "$@"
