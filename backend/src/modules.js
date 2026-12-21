const { Controller, Module, Get, Post, Patch, Req, Res, HttpCode } = require('@nestjs/common');
function feature(name, routes) {
  const controller = class {};
  Object.defineProperty(controller, 'name', { value: name + 'Controller' });
  Controller('api')(controller);
  for (const [key, fn] of Object.entries(routes)) {
    const [verb, path] = key.split(' ');
    const prop = verb + path;
    controller.prototype[prop] = fn;
    const d = Object.getOwnPropertyDescriptor(controller.prototype, prop);
    ({ GET: Get, POST: Post, PATCH: Patch })[verb](path)(controller.prototype, prop, d);
    HttpCode(200)(controller.prototype, prop, d);
    Req()(controller.prototype, prop, 0);
    if (fn.length > 1) Res({ passthrough: true })(controller.prototype, prop, 1);
  }
  const mod = class {};
  Object.defineProperty(mod, 'name', { value: name + 'Module' });
  Module({ controllers: [controller] })(mod);
  return mod;
}
module.exports = (ctx) => {
  const messages = require('./communications')(ctx);
  const imports = [
    feature('Messages', messages.routes),
    feature('Storefront', require('./storefront')(ctx)),
    feature('Identity', require('./identity')(ctx)),
    feature('Business', require('./business')(ctx)),
    feature('Billing', require('./billing')(ctx)),
  ];
  return { imports, install: messages.install };
};
