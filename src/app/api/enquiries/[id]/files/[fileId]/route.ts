import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import fs from 'fs';
import path from 'path';
import { requirePermissionApi } from '@/lib/rbac/server-access';
import { ensureEnquirySessionAccess } from '@/lib/enquiries/access';

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; fileId: string }> }
) {
  try {
    const { ctx, errorResponse } = await requirePermissionApi(req, 'enquiries.edit');
    if (errorResponse) return errorResponse;

    const { id, fileId } = await params;

    const file = await prisma.enquiryFile.findUnique({
      where: { id: fileId },
      include: { enquiry: { select: { salespersonId: true, enteredById: true } } },
    });

    if (!file || file.enquiryId !== id) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }
    const ownershipError = ensureEnquirySessionAccess(file.enquiry, ctx.session);
    if (ownershipError) return ownershipError;

    // Attempt deleting on-disk file if it exists
    if (file.url) {
      const relativePath = file.url.startsWith('/') ? file.url.slice(1) : file.url;
      const diskPath = path.join(process.cwd(), 'public', relativePath.replace(/^uploads\//, 'uploads/'));
      try {
        if (fs.existsSync(diskPath)) {
          fs.unlinkSync(diskPath);
        }
      } catch (err) {
        console.warn('Could not remove file from disk:', err);
      }
    }

    await prisma.enquiryFile.delete({ where: { id: fileId } });

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    console.error('Error in DELETE /api/enquiries/[id]/files/[fileId]:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete file' }, { status: 500 });
  }
}
