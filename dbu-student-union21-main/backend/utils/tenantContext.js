const { AsyncLocalStorage } = require('async_hooks');

const storage = new AsyncLocalStorage();

const runWithTenantContext = (context, callback) =>
  storage.run(Object.freeze({ ...context }), callback);

const getTenantContext = () => storage.getStore() || null;

module.exports = { runWithTenantContext, getTenantContext };
