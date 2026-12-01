import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

async function main() {
  const leads = await prisma.leadEngineItem.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      leadCode: true,
      companyName: true,
      category: true,
      segment: true,
      website: true,
      address: true,
      phone: true,
      email: true,
      contactPerson: true,
      aiStatus: true,
      notableProjects: true,
      scaleSummary: true,
      employeeCount: true,
      businessOverview: true,
      socialLinks: true,
    },
  });

  const enrichedDossier = leads.map((l) => {
    const missingFields: string[] = [];
    if (!l.phone) missingFields.push('phone');
    else if (l.phone.startsWith('+1') || l.phone.startsWith('+44')) missingFields.push('local_indian_phone (current is international)');

    if (!l.email) missingFields.push('email');
    if (!l.contactPerson) missingFields.push('decision_maker_contact_person');
    if (!l.notableProjects || l.notableProjects.length === 0) missingFields.push('notable_projects');
    if (!l.employeeCount) missingFields.push('employee_count');
    if (!l.businessOverview) missingFields.push('business_overview');

    const socialProfiles = (l.socialLinks as any)?.socialProfiles || {};
    if (!socialProfiles.linkedin && !(l.socialLinks as any)?.linkedin) missingFields.push('linkedin');
    if (!socialProfiles.instagram) missingFields.push('instagram');

    return {
      ...l,
      missingFields,
      needsEnrichment: missingFields.length > 0 || l.aiStatus === 'PENDING',
    };
  });

  const outputPath = path.join(__dirname, 'pending-leads-dossier.json');
  fs.writeFileSync(outputPath, JSON.stringify(enrichedDossier, null, 2), 'utf-8');

  const pendingCount = enrichedDossier.filter((l) => l.needsEnrichment).length;
  console.log(`[EXPORT] Exported ${leads.length} total leads (${pendingCount} with missing data or pending AI optimization).`);
  console.log(`[EXPORT] Dossier written to: ${outputPath}`);
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
