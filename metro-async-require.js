/**
 * Expo 57 asyncRequire tries a sync importAll() first. If the split chunk
 * is not in the main bundle, Metro throws "Requiring unknown module".
 * Load the lazy bundle first, then import — the pre-56.0.10 behavior.
 */

function maybeLoadBundle(moduleID, paths) {
  const prefix = typeof __METRO_GLOBAL_PREFIX__ === 'string' ? __METRO_GLOBAL_PREFIX__ : '';
  const loadBundle = globalThis[`${prefix}__loadBundleAsync`];
  if (loadBundle == null || paths == null) return undefined;
  const bundlePath = paths[String(moduleID)];
  if (bundlePath == null) return undefined;
  return loadBundle(bundlePath);
}

function asyncRequireImpl(moduleID, paths, moduleName) {
  const importAll = () => require.importAll(moduleID, moduleName);
  const pending = maybeLoadBundle(moduleID, paths);
  if (pending != null) return pending.then(importAll);
  try {
    return importAll();
  } catch (error) {
    const retry = maybeLoadBundle(moduleID, paths);
    if (retry != null) return retry.then(importAll);
    throw error;
  }
}

function asyncRequire(moduleID, paths, moduleName) {
  const ret = asyncRequireImpl(moduleID, paths, moduleName);
  const promise = Promise.resolve(ret);
  promise._result = ret;
  return promise;
}

asyncRequire.unstable_importMaybeSync = function (moduleID, paths) {
  return asyncRequireImpl(moduleID, paths);
};

asyncRequire.prefetch = function (moduleID, paths) {
  maybeLoadBundle(moduleID, paths)?.then(
    () => undefined,
    () => undefined,
  );
};

asyncRequire.unstable_resolve = function (moduleID, paths) {
  if (!paths) throw new Error('Bundle splitting is required for Web Worker imports');
  const id = paths[moduleID];
  if (!id) throw new Error('Worker import is missing from split bundle paths: ' + id);
  return id;
};

module.exports = asyncRequire;
