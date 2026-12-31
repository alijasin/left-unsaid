const nextConfig = {
  serverExternalPackages: ['pg'],
  outputFileTracingIncludes: { '/sitemap.xml': ['./public/plays/*.json'], '/plays/**/*': ['./public/plays/*.json'], '/plays/*': ['./public/plays/*.json'], '/readers': ['./db/*.sql','./public/plays/*.json'], '/readers/**/*': ['./db/*.sql','./public/plays/*.json'], '/search': ['./db/*.sql','./public/plays/*.json','./public/search-index.json'], '/api/*': ['./db/*.sql','./public/plays/*.json'], '/api/**/*': ['./db/*.sql','./public/plays/*.json','./public/search-index.json','./public/text-audit.json'], '/api/library': ['./db/*.sql','./public/plays/*.json'], '/api/community': ['./db/*.sql'], '/api/community/**/*': ['./db/*.sql'], '/api/moderation': ['./db/*.sql'], '/api/moderation/**/*': ['./db/*.sql'] },
  poweredByHeader: false,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Frame-Options', value: 'DENY' },
      ],
    }];
  },
};
export default nextConfig;
