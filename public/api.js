export async function request(path, body) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch('/api' + path, {
      signal: controller.signal,
      ...(body === undefined ? {} : {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      }),
    });
    let result;
    try { result = await response.json(); }
    catch (error) {
      if (controller.signal.aborted) throw error;
      throw Object.assign(new Error('Floppy no ha recibido una respuesta válida. Inténtalo de nuevo.'), { status: response.status, retryable: response.ok });
    }
    if (!response.ok) throw Object.assign(new Error(result?.error || 'No se ha podido completar la petición. Inténtalo de nuevo.'), { status: response.status });
    return result;
  } catch (error) {
    if (controller.signal.aborted) throw new Error('La conexión está tardando demasiado. Inténtalo de nuevo.');
    if (error instanceof TypeError) throw new Error('No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.');
    throw error;
  } finally { clearTimeout(timeout); }
}
