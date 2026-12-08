import base from './eslint/base.mjs';

export default [...base(import.meta.dirname), { ignores: ['test/fixtures/**'] }];
