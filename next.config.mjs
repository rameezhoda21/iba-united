export default {
  devIndicators: false,
  async rewrites() {
    const origin = process.env.API_ORIGIN || (process.env.VERCEL ? null : 'http://127.0.0.1:8010')
    return [{ source: '/api/:path*', destination: origin ? origin + '/:path*' : '/api/' }]
  },
}
