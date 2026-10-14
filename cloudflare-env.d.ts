declare namespace Cloudflare {
  interface Env {
    ICECAT_API_TOKEN?: string;
    ICECAT_CONTENT_TOKEN?: string;
    DB?: D1Database;
    BUCKET?: R2Bucket;
    CARTLYST_LOCAL_PROTOTYPE?: string;
  }
}
