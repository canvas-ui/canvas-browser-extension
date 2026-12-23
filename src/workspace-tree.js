export const DEFAULT_WORKSPACE_TREE_NAME = 'directory';

export function workspaceTreeSegment(tree) {
  return tree && tree !== DEFAULT_WORKSPACE_TREE_NAME ? `/trees/${encodeURIComponent(tree)}` : '';
}

// Path out of the several shapes the server uses for a context/tree selector.
function pathFromSpec(spec) {
  if (!spec) return null;
  if (typeof spec === 'string') return spec;
  if (typeof spec === 'object') return spec.path || spec.contextSpec || null;
  return null;
}

export function workspaceEventPath(payload) {
  return pathFromSpec(payload.directorySpec) ??
    pathFromSpec(payload.directory) ??
    pathFromSpec(payload.contextSpec) ??
    pathFromSpec(payload.context);
}
