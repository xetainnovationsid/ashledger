/**
 * Record pages use a query parameter (?id=) instead of a dynamic path segment so every page is a static shell
 * that the service worker can cache and open offline, for records created on the device.
 */
export const lihatUrl = (id: string) => `/kejadian/lihat?id=${encodeURIComponent(id)}`;
export const lihatKendalaUrl = (id: string) => `${lihatUrl(id)}#kendala-sinkron`;
export const ubahUrl = (id: string) => `/kejadian/ubah?id=${encodeURIComponent(id)}`;
export const referensiUrl = (id: string) => `/admin/referensi/ubah?id=${encodeURIComponent(id)}`;
