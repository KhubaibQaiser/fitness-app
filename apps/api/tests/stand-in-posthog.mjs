globalThis.fetch = (url) => {
  process.stdout.write(`SENT ${url}\n`);
  return Promise.resolve(new Response('{"results":{}}'));
};
