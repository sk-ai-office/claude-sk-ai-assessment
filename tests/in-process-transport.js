import {Readable} from 'node:stream';

// Exercise the real handler without opening a socket in restricted environments.
// This verifies request/response logic, not the network or hosting layer.
export function inProcessFetch(handler) {
  return async (input, options = {}) => {
    const url = new URL(input);
    const headers = Object.fromEntries(new Headers(options.headers).entries());
    headers.host ??= url.host;
    const req = Readable.from(options.body === undefined ? [] : [Buffer.from(options.body)]);
    Object.assign(req, {url: url.pathname + url.search, method: options.method || 'GET', headers, socket:{remoteAddress:'127.0.0.1'}});
    const responseHeaders = new Headers();
    let responseBody = '', ended = false;
    const res = {statusCode:200, setHeader(name,value){responseHeaders.set(name,String(value));}, end(value=''){responseBody += value; ended=true;}};
    await handler(req,res);
    if (!ended) throw new Error('The handler did not finish its response.');
    return new Response(responseBody,{status:res.statusCode,headers:responseHeaders});
  };
}
