/* Copyright 2025 Supovia LLC */

// How the page the browser lands on after `supovia login` names this
// product. `colorPrimary` is `@supovia/shared/colorPrimary`, copied
// because a published CLI cannot depend on that private package;
// shell/__tests__/cliCallbackBrandFleet.test.js keeps the two in step.
export default { productName: 'Supovia', colorPrimary: '#009E75' }
