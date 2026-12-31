import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi, requirePermissionApi } from '@/lib/rbac/server-access';
import { readinessOf, nextQuoteNumber, followupInfo, versionLabelOf, normalizeQuoteStatus } from '@/lib/quotations/quoteService';
import { sendPushToEmployee, sendPushToRoles } from '@/lib/telephony/fcm';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { action } = body;

    const needsApprove = action === 'APPROVE' || action === 'REJECT' || action === 'REJECT_APPROVAL' || action === 'MARK_SENT' || action === 'VERIFY';
    const { ctx, errorResponse } = needsApprove
      ? await requirePermissionApi(req, 'quotations.approve')
      : await requireAnyPermissionApi(req, ['quotations.edit', 'quotations.approve']);
    if (errorResponse) return errorResponse;
    const session = ctx.session;
    const userId = session.userId;
    const userName = session.name;
    const userRole = session.role;

    const quotation = await prisma.quotation.findUnique({
      where: { id },
      include: {
        client: true,
        enquiry: true,
        versions: {
          orderBy: { versionNo: 'desc' },
          take: 1,
          include: { items: true, additionalCharges: true }
        }
      }
    });

    if (!quotation) {
      return NextResponse.json({ error: 'Quotation not found' }, { status: 404 });
    }

    const currentVersion = quotation.versions[0];
    if (!currentVersion) {
      return NextResponse.json({ error: 'No active version for quotation' }, { status: 400 });
    }

    // Ownership check for Sales Rep
    if (userRole === 'SALES') {
      const isOwner =
        (session.employeeId && quotation.salespersonId === session.employeeId) ||
        (session.employeeId && quotation.enquiry?.salespersonId === session.employeeId) ||
        quotation.enquiry?.enteredById === session.userId ||
        currentVersion.createdById === session.userId;

      if (!isOwner) {
        return NextResponse.json(
          { error: 'Forbidden: You can only perform actions on your own quotations' },
          { status: 403 }
        );
      }
    }

    const currentStatus = normalizeQuoteStatus(currentVersion.status);
    let newStatus = currentStatus;
    let extraVersionData: any = {};
    let extraQuoteData: any = {};

    switch (action) {
      case 'SUBMIT_FOR_VERIFICATION':
      case 'SUBMIT_VERIFICATION': {
        if (currentStatus !== 'Draft') {
          return NextResponse.json({ error: 'Only a draft can be submitted for verification' }, { status: 400 });
        }

        // 1. Mandatory 8-point Readiness check
        const readiness = readinessOf(quotation, quotation.client);
        if (!readiness.ready) {
          const open = readiness.items.filter(i => !i.done);
          return NextResponse.json(
            {
              error: `Not ready to submit: ${open.map(i => `${i.label} (${i.detail})`).join('; ')}`,
              errors: open.map(i => `${i.label}: ${i.detail}`),
              readiness
            },
            { status: 400 }
          );
        }

        // 2. Assign client-facing quotation number if not numbered yet
        if (!quotation.code) {
          const officialNumber = await nextQuoteNumber();
          extraQuoteData.code = officialNumber;
          extraQuoteData.quotationNumber = officialNumber;
          extraVersionData.versionCode = `${officialNumber}-${versionLabelOf(currentVersion.versionNo)}`;
        }

        newStatus = 'Verification Required';
        extraVersionData.submittedAt = new Date();

        // 3. Advance linked Enquiry to 'Quoted'
        if (quotation.enquiryId) {
          await prisma.enquiry.update({
            where: { id: quotation.enquiryId },
            data: { stage: 'Quoted', status: 'IN_PROGRESS' }
          }).catch(console.error);
        }
        break;
      }

      case 'VERIFY': {
        if (currentStatus !== 'Verification Required') {
          return NextResponse.json({ error: 'Quote is not awaiting verification' }, { status: 400 });
        }
        newStatus = 'Admin Approval Required';
        extraVersionData = {
          verifiedById: userId,
          verifiedByName: userName,
          verifiedAt: new Date()
        };
        break;
      }

      case 'APPROVE': {
        if (userRole !== 'SUPER_ADMIN') {
          return NextResponse.json({ error: 'Forbidden: Only Super Admin can approve quotations' }, { status: 403 });
        }
        if (currentStatus !== 'Admin Approval Required') {
          return NextResponse.json({ error: 'Quote is not awaiting approval' }, { status: 400 });
        }
        newStatus = 'Approved';
        extraVersionData = {
          approvedById: userId,
          approvedByName: userName,
          approvedAt: new Date(),
          verifiedAt: currentVersion.verifiedAt || new Date(),
          verifiedById: currentVersion.verifiedById || userId,
          verifiedByName: currentVersion.verifiedByName || userName
        };
        break;
      }

      case 'REJECT_APPROVAL':
      case 'REJECT': {
        if (userRole !== 'SUPER_ADMIN') {
          return NextResponse.json({ error: 'Forbidden: Only Super Admin can reject quotations' }, { status: 403 });
        }
        newStatus = 'Not Approved';
        break;
      }

      case 'MARK_SENT': {
        if (currentStatus !== 'Approved') {
          return NextResponse.json({ error: 'Only an Approved quote can be marked Sent' }, { status: 400 });
        }
        newStatus = 'Sent';
        extraVersionData = {
          sentAt: new Date()
        };
        break;
      }

      case 'LOG_FOLLOWUP': {
        if (currentStatus !== 'Sent') {
          return NextResponse.json({ error: 'Follow-up only applies to a quote that has been sent' }, { status: 400 });
        }
        const existingFollowups = Array.isArray(currentVersion.followupDoneAt)
          ? (currentVersion.followupDoneAt as string[])
          : [];
        extraVersionData = {
          followupDoneAt: [...existingFollowups, new Date().toISOString()]
        };

        // Write CommunicationLog entry if details provided
        if (body.description && quotation.enquiryId) {
          await prisma.communicationLog.create({
            data: {
              enquiryId: quotation.enquiryId,
              stage: 'Quote',
              date: new Date().toISOString().slice(0, 10),
              mode: body.mode || 'Phone',
              description: body.description,
              comment: body.comment || null,
              loggedById: userId,
              loggedByName: userName
            }
          }).catch(console.error);
        }
        break;
      }

      case 'CONVERT':
      case 'CLIENT_APPROVED': {
        if (currentStatus !== 'Sent') {
          return NextResponse.json({ error: 'Only a sent quote can be converted' }, { status: 400 });
        }
        newStatus = 'Converted';
        extraVersionData = {
          decidedAt: new Date()
        };

        // Advance linked enquiry to 'Converted'
        if (quotation.enquiryId) {
          await prisma.enquiry.update({
            where: { id: quotation.enquiryId },
            data: { stage: 'Converted', status: 'CONVERTED', outcome: 'Open' }
          }).catch(console.error);
        }
        break;
      }

      case 'REJECT_CLIENT':
      case 'CLIENT_REJECTED': {
        if (currentStatus !== 'Sent') {
          return NextResponse.json({ error: 'Only a sent quote can be rejected' }, { status: 400 });
        }
        newStatus = 'Not Converted';
        const reason = body.notConvertedReason || body.reason || 'Price Too High';
        extraVersionData = {
          notConvertedReason: reason,
          decidedAt: new Date()
        };

        // Mark linked enquiry as Lost
        if (quotation.enquiryId) {
          await prisma.enquiry.update({
            where: { id: quotation.enquiryId },
            data: {
              outcome: 'Lost',
              lostAtStage: 'Quoted',
              lostReason: body.lostReasonId || reason,
              lostNote: reason,
              status: 'DROPPED'
            }
          }).catch(console.error);
        }
        break;
      }

      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }

    // Update version
    const updatedVersion = await prisma.quotationVersion.update({
      where: { id: currentVersion.id },
      data: {
        status: newStatus,
        ...extraVersionData
      },
      include: { items: true, additionalCharges: true }
    });

    // Update parent quotation
    const updatedQuote = await prisma.quotation.update({
      where: { id },
      data: {
        status: newStatus,
        ...extraQuoteData
      }
    });

    const fu = followupInfo(updatedVersion);
    const effectiveStatus = fu.followupNeeded ? 'Followup Needed' : updatedVersion.status;

    const quoteLabel = updatedQuote.code || updatedQuote.quotationNumber || 'Quotation';
    const clientName = quotation.client?.name || 'Client';

    if (action === 'SUBMIT_FOR_VERIFICATION' || action === 'SUBMIT_VERIFICATION') {
      await sendPushToRoles(
        ['SUPER_ADMIN', 'MANAGER'],
        {
          title: 'Quotation Submitted for Verification',
          body: `${quoteLabel} · ${clientName} · submitted by ${userName}`,
          data: {
            type: 'QUOTATION_SUBMITTED',
            quotationId: updatedQuote.id,
            route: '/app/quotations',
          },
        },
        session.userId
      ).catch(() => {});
    } else if (
      (action === 'VERIFY' ||
        action === 'APPROVE' ||
        action === 'REJECT' ||
        action === 'REJECT_APPROVAL') &&
      quotation.salespersonId
    ) {
      const actionMeta =
        action === 'VERIFY'
          ? { title: 'Quotation Verified', type: 'QUOTATION_VERIFIED', verb: 'verified' }
          : action === 'APPROVE'
            ? { title: 'Quotation Approved', type: 'QUOTATION_APPROVED', verb: 'approved' }
            : { title: 'Quotation Not Approved', type: 'QUOTATION_REJECTED', verb: 'rejected' };

      await sendPushToEmployee(quotation.salespersonId, {
        title: actionMeta.title,
        body: `${quoteLabel} · ${clientName} · ${actionMeta.verb} by ${userName}`,
        data: {
          type: actionMeta.type,
          quotationId: updatedQuote.id,
          route: '/app/quotations',
        },
      }).catch(() => {});
    }

    return NextResponse.json({
      id: updatedQuote.id,
      code: updatedQuote.code,
      number: updatedQuote.code,
      quotationNumber: updatedQuote.quotationNumber,
      status: updatedVersion.status,
      effectiveStatus,
      latestVersion: {
        ...updatedVersion,
        versionLabel: versionLabelOf(updatedVersion.versionNo),
        createdAt: updatedVersion.createdAt.toISOString()
      }
    });
  } catch (err: any) {
    console.error('Error executing quotation action:', err);
    return NextResponse.json({ error: err.message || 'Action failed' }, { status: 500 });
  }
}
