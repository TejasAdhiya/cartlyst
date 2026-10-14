declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    CARTLYST_LOCAL_PROTOTYPE?: string;
  }
}
