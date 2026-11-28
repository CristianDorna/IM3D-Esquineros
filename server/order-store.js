import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Almacén de pedidos en un archivo JSON.
 * Las escrituras se encadenan para que dos notificaciones simultáneas no se pisen.
 * En hosts con disco efímero, apuntá ORDERS_FILE a un volumen persistente.
 */
export function createOrderStore(filePath) {
  let queue = Promise.resolve();

  async function readAll() {
    try {
      return JSON.parse(await readFile(filePath, "utf8"));
    } catch (error) {
      if (error.code === "ENOENT") return {};
      throw error;
    }
  }

  async function writeAll(orders) {
    await mkdir(path.dirname(filePath), { recursive: true });
    const temporaryFile = `${filePath}.tmp`;
    await writeFile(temporaryFile, JSON.stringify(orders, null, 2));
    await rename(temporaryFile, filePath);
  }

  function update(mutator) {
    const run = queue.then(async () => {
      const orders = await readAll();
      const result = mutator(orders);
      await writeAll(orders);
      return result;
    });
    queue = run.catch(() => {});
    return run;
  }

  return {
    create(order) {
      return update((orders) => {
        orders[order.id] = order;
        return order;
      });
    },
    patch(id, changes) {
      return update((orders) => {
        if (!orders[id]) return null;
        orders[id] = { ...orders[id], ...changes, updatedAt: new Date().toISOString() };
        return orders[id];
      });
    },
  };
}
