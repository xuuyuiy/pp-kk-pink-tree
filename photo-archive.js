const storeName = 'photos';

export function openPhotoArchive() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('pp-kk-christmas-album', 1);
        let blocked = false;

        request.onupgradeneeded = () => {
            request.result.createObjectStore(storeName, { keyPath: 'id', autoIncrement: true });
        };
        request.onblocked = () => {
            blocked = true;
            reject(new Error('The photo archive is open in another version of this page.'));
        };
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            const db = request.result;
            if (blocked) {
                db.close();
                return;
            }
            db.onversionchange = () => db.close();

            function transact(mode, operation) {
                return new Promise((finish, fail) => {
                    const transaction = db.transaction(storeName, mode);
                    const result = operation(transaction.objectStore(storeName));
                    transaction.oncomplete = () => finish(result);
                    transaction.onabort = () => fail(transaction.error);
                });
            }

            resolve({
                async list() {
                    const request = await transact('readonly', store => store.getAll());
                    return request.result;
                },
                async add(photos) {
                    const requests = await transact('readwrite', store => photos.map(photo => store.add(photo)));
                    return requests.map(request => request.result);
                },
                setShown(id, shown) {
                    return transact('readwrite', store => {
                        const request = store.get(id);
                        request.onsuccess = () => {
                            if (!request.result) {
                                store.transaction.abort();
                                return;
                            }
                            store.put({ ...request.result, shown });
                        };
                    });
                },
                remove(id) {
                    return transact('readwrite', store => store.delete(id));
                }
            });
        };
    });
}
