import { prisma } from '../src/lib/prisma';

async function main() {
  const lead = await prisma.leadEngineItem.findFirst({
    include: {
      convertedEnquiry: true,
      assignedTo: true,
    }
  });
  console.log('--- SAMPLE LEAD DATA KEYS ---');
  if (!lead) {
    console.log('No leads found in database.');
    return;
  }
  console.log('Fields:', Object.keys(lead));
  console.log('primaryDecisionMaker:', JSON.stringify(lead.primaryDecisionMaker, null, 2));
  console.log('socialLinks:', JSON.stringify(lead.socialLinks, null, 2));
  console.log('rawIntelligence keys:', lead.rawIntelligence ? Object.keys(lead.rawIntelligence as any) : null);
  console.log('auditLog:', JSON.stringify(lead.auditLog, null, 2));
  console.log('scaleSummary:', lead.scaleSummary);
  console.log('notableProjects:', lead.notableProjects);
  console.log('businessOverview:', lead.businessOverview);
  console.log('icpVerdictReason:', lead.icpVerdictReason);
  console.log('employeeCount:', lead.employeeCount);
}

main().catch(console.error).finally(() => prisma.$disconnect());
