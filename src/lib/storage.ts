import fs from "fs/promises";
import path from "path";

export interface StorageService {
  uploadFile(buffer: Buffer, filename: string, mimeType?: string): Promise<string>;
}

class LocalStorageService implements StorageService {
  private uploadDir: string;

  constructor() {
    // Save files to public/uploads, which Next.js serves statically
    this.uploadDir = path.join(process.cwd(), "public", "uploads");
  }

  async uploadFile(buffer: Buffer, filename: string, mimeType?: string): Promise<string> {
    // Ensure the upload directory exists
    await fs.mkdir(this.uploadDir, { recursive: true });

    // Generate a unique filename to prevent overwrites
    const ext = path.extname(filename);
    const base = path.basename(filename, ext).replace(/[^a-zA-Z0-9]/g, "_");
    const uniqueName = `${base}_${Date.now()}${ext}`;
    const filePath = path.join(this.uploadDir, uniqueName);

    // Write file to filesystem
    await fs.writeFile(filePath, buffer);

    // Return the relative public path that Next.js serves at
    return `/uploads/${uniqueName}`;
  }
}

// In production, you would configure an S3/R2 storage service.
// This is structured so you can switch implementations easily.
class S3StorageService implements StorageService {
  async uploadFile(buffer: Buffer, filename: string, mimeType?: string): Promise<string> {
    // If S3 environment variables are configured, we could do S3 uploads.
    // Fall back to local storage since AWS is not configured.
    console.log("S3 configuration missing, falling back to Local Storage");
    return storageService.uploadFile(buffer, filename, mimeType);
  }
}

export const storageService = new LocalStorageService();
