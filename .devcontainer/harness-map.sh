#!/usr/bin/env bash
set -u

repo=https://github.com/theomonfort/harness-map
source_dir="$HOME/.copilot/extensions/harness-map"
extension_id=theomonfort.harness-map

warn() {
  printf 'Harness Map: %s\n' "$*" >&2
}

clone_source() {
  if [[ ! -e "$source_dir" && ! -L "$source_dir" ]]; then
    mkdir -p "${source_dir%/*}" && git clone "$repo.git" "$source_dir"
  fi
}

package_extension() (
  cd "$source_dir" || exit 1
  npx --yes @vscode/vsce package -o "$1" \
    --baseContentUrl "$repo/blob/main" \
    --baseImagesUrl https://raw.githubusercontent.com/theomonfort/harness-map/main
)

find_vscode_cli() {
  if [[ -S "${VSCODE_IPC_HOOK_CLI:-}" ]] && command -v code >/dev/null; then
    vscode_cli=(code)
    return
  fi

  # Lifecycle hooks may not inherit the integrated terminal's CLI socket or PATH.
  local server
  for server in /vscode/bin/*/*/bin/code-server \
    "${VSCODE_AGENT_FOLDER:-$HOME/.vscode-server}"/bin/*/bin/code-server \
    "${VSCODE_AGENT_FOLDER:-$HOME/.vscode-server}"/cli/servers/*/server/bin/code-server; do
    if [[ -x "$server" ]]; then
      local remote_cli="${server%/*}/remote-cli/code"
      if [[ -S "${VSCODE_IPC_HOOK_CLI:-}" && -x "$remote_cli" ]]; then
        vscode_cli=("$remote_cli")
      else
        vscode_cli=("$server")
      fi
      return
    fi
  done
  return 1
}

extension_is_installed() {
  grep -Fxiq "$extension_id" <<< "$1"
}

install_extension() (
  if ! find_vscode_cli; then
    warn "VS Code Server CLI not found; skipping installation for this attach."
    return
  fi
  if ! installed=$(timeout 30s "${vscode_cli[@]}" --list-extensions); then
    warn "Could not list installed VS Code extensions; skipping installation for this attach."
    return
  fi
  if extension_is_installed "$installed"; then
    return
  fi

  if ! clone_source || ! temp_dir=$(mktemp -d); then
    warn "Could not prepare the extension source or a temporary directory."
    return
  fi
  trap 'rm -f -- "$temp_dir/harness-map.vsix"; rmdir -- "$temp_dir"' EXIT
  if ! package_extension "$temp_dir/harness-map.vsix"; then
    warn "Could not package the VS Code extension."
    return
  fi
  if ! timeout 60s "${vscode_cli[@]}" --install-extension "$temp_dir/harness-map.vsix" ||
    ! installed=$(timeout 30s "${vscode_cli[@]}" --list-extensions) ||
    ! extension_is_installed "$installed"; then
    warn "Could not confirm VS Code extension installation; will retry on the next attach."
  fi
)

case "${1:-}" in
  clone) clone_source || warn "Could not clone the extension source." ;;
  install) install_extension ;;
  *) warn "Usage: $0 {clone|install}"; exit 2 ;;
esac
