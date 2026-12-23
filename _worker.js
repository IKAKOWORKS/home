// /playground/video/ だけで動く。Cloudflare Pages の静的配信は動画の部分読み込み（Range）に応えず、
// 途中への移動や iPhone の Safari での再生に支障が出るため、ここで切り出して返す。
export default {
  async fetch(request, env) {
    const headers = new Headers(request.headers);
    const range = headers.get("Range");
    headers.delete("Range");
    if (range) for (const h of ["If-None-Match", "If-Modified-Since"]) headers.delete(h);
    const res = await env.ASSETS.fetch(new Request(request.url, { method: request.method, headers }));
    if (request.method !== "GET" || res.status !== 200 || !(res.headers.get("Content-Type") || "").startsWith("video/")) return res;

    const out = new Headers(res.headers);
    out.set("Accept-Ranges", "bytes");
    const m = /^bytes=(\d*)-(\d*)$/.exec(range || "");
    if (!m || (!m[1] && !m[2])) return new Response(res.body, { status: 200, headers: out });

    const buf = await res.arrayBuffer();
    const size = buf.byteLength;
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    out.delete("Content-Length");
    if (start >= size || start > end) {
      out.set("Content-Range", `bytes */${size}`);
      return new Response(null, { status: 416, headers: out });
    }
    out.set("Content-Range", `bytes ${start}-${end}/${size}`);
    return new Response(new Uint8Array(buf, start, end - start + 1), { status: 206, headers: out });
  },
};
