import { get, post, put, patch, del } from './client.js';

// One function per backend endpoint, grouped by controller.

export const customers = {
  register: (b) => post('/api/customers', b),
  list: () => get('/api/customers'),
  get: (id) => get(`/api/customers/${id}`),
  update: (id, b) => put(`/api/customers/${id}`, b),
  deactivate: (id) => del(`/api/customers/${id}`),
};

export const vendors = {
  register: (b) => post('/api/vendors/register', b),
  list: () => get('/api/vendors'),
  get: (id) => get(`/api/vendors/${id}`),
  update: (id, b) => put(`/api/vendors/${id}`, b),
  remove: (id) => del(`/api/vendors/${id}`),
};

export const categories = {
  list: () => get('/api/categories'),
  get: (id) => get(`/api/categories/${id}`),
  create: (b) => post('/api/categories', b),
  update: (id, b) => put(`/api/categories/${id}`, b),
  remove: (id) => del(`/api/categories/${id}`),
};

export const products = {
  list: () => get('/api/products'),
  get: (id) => get(`/api/products/${id}`),
  create: (b) => post('/api/products', b),
  update: (id, b) => put(`/api/products/${id}`, b),
};



export const cart = {
  get: (cid) => get(`/api/carts/customer/${cid}`),
  add: (cid, b) => post(`/api/carts/customer/${cid}/items`, b),
  update: (cid, itemId, b) => put(`/api/carts/customer/${cid}/items/${itemId}`, b),
  remove: (cid, itemId) => del(`/api/carts/customer/${cid}/items/${itemId}`),
  clear: (cid) => del(`/api/carts/customer/${cid}/items`),
};

export const wishlist = {
  get: (cid) => get(`/api/wishlist/customer/${cid}`),
  add: (cid, pid) => post(`/api/wishlist/customer/${cid}/items/${pid}`),
  remove: (cid, pid) => del(`/api/wishlist/customer/${cid}/items/${pid}`),
  clear: (cid) => del(`/api/wishlist/customer/${cid}/clear`),
  moveToCart: (cid, pid) => post(`/api/wishlist/customer/${cid}/items/${pid}/move-to-cart`),
};

export const orders = {
  checkout: (cid, couponCode) => post(`/api/orders/checkout/${cid}`, undefined, { couponCode }),
  get: (id) => get(`/api/orders/${id}`),
  byCustomer: (cid) => get(`/api/orders/customer/${cid}`),
  cancel: (id) => put(`/api/orders/${id}/cancel`),
};

export const payments = {
  simulate: (orderId, b) => post(`/api/payments/orders/${orderId}/simulate`, b),
  get: (id) => get(`/api/payments/${id}`),
  byOrder: (orderId) => get(`/api/payments/orders/${orderId}`),
};

export const fulfillment = {
  vendorShipments: (vid) => get(`/api/fulfillment/vendors/${vid}/shipments`),
  vendorShipment: (vid, sid) => get(`/api/fulfillment/vendors/${vid}/shipments/${sid}`),
  orderShipments: (oid) => get(`/api/fulfillment/orders/${oid}/shipments`),
  pack: (vid, sid) => put(`/api/fulfillment/vendors/${vid}/shipments/${sid}/pack`),
  dispatch: (vid, sid, b) => put(`/api/fulfillment/vendors/${vid}/shipments/${sid}/dispatch`, b),
  deliver: (sid) => put(`/api/fulfillment/shipments/${sid}/deliver`),
};

export const returns = {
  request: (cid, oid, itemId, b) => post(`/api/returns/customer/${cid}/orders/${oid}/items/${itemId}`, b),
  byCustomer: (cid) => get(`/api/returns/customer/${cid}`),
  byVendor: (vid) => get(`/api/returns/vendor/${vid}`),
  get: (id) => get(`/api/returns/${id}`),
  approve: (rid, vid) => put(`/api/returns/${rid}/vendor/${vid}/approve`),
  reject: (rid, vid) => put(`/api/returns/${rid}/vendor/${vid}/reject`),
  received: (rid, vid) => put(`/api/returns/${rid}/vendor/${vid}/received`),
};

export const refunds = {
  simulate: (returnId, b) => post(`/api/refunds/returns/${returnId}/simulate`, b),
  get: (id) => get(`/api/refunds/${id}`),
  byReturn: (returnId) => get(`/api/refunds/returns/${returnId}`),
  byPayment: (paymentId) => get(`/api/refunds/payments/${paymentId}`),
};

export const reviews = {
  create: (cid, pid, b) => post(`/api/reviews/customer/${cid}/product/${pid}`, b),
  byProduct: (pid) => get(`/api/reviews/product/${pid}`),
  byCustomer: (cid) => get(`/api/reviews/customer/${cid}`),
  rating: (pid) => get(`/api/reviews/product/${pid}/rating`),
  update: (rid, cid, b) => put(`/api/reviews/${rid}/customer/${cid}`, b),
  remove: (rid, cid) => del(`/api/reviews/${rid}/customer/${cid}`),
};

export const coupons = {
  create: (b) => post('/api/coupons', b),
  list: () => get('/api/coupons'),
  active: () => get('/api/coupons/active'),
  get: (id) => get(`/api/coupons/${id}`),
  update: (id, b) => put(`/api/coupons/${id}`, b),
  activate: (id) => patch(`/api/coupons/${id}/activate`),
  deactivate: (id) => patch(`/api/coupons/${id}/deactivate`),
  calculateDiscount: (id, orderAmount) => get(`/api/coupons/${id}/calculate-discount`, { orderAmount }),
};

export const couponUsages = {
  byCustomer: (cid) => get(`/api/coupon-usages/customers/${cid}`),
  byCoupon: (id) => get(`/api/coupon-usages/coupons/${id}`),
  totalCount: (id) => get(`/api/coupon-usages/coupons/${id}/count`),
  customerCount: (id, cid) => get(`/api/coupon-usages/coupons/${id}/customers/${cid}/count`),
};

export const commissions = {
  updateRate: (vid, b) => patch(`/api/commissions/vendors/${vid}/rate`, b),
  byVendor: (vid) => get(`/api/commissions/vendors/${vid}`),
  summary: (vid) => get(`/api/commissions/vendors/${vid}/summary`),
  byOrder: (oid) => get(`/api/commissions/orders/${oid}`),
};

export const settlements = {
  request: (vid) => post(`/api/settlements/vendors/${vid}/request`),
  byVendor: (vid) => get(`/api/settlements/vendors/${vid}`),
  get: (id) => get(`/api/settlements/${id}`),
  approve: (id) => patch(`/api/settlements/${id}/approve`),
  simulate: (id, simulateSuccess) => post(`/api/settlements/${id}/simulate`, { simulateSuccess }),
};

export const reconciliation = {
  order: (id) => get(`/api/reconciliation/orders/${id}`),
  vendor: (id) => get(`/api/reconciliation/vendors/${id}`),
  settlement: (id) => get(`/api/reconciliation/settlements/${id}`),
};
