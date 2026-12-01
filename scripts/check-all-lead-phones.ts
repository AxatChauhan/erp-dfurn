import { prisma } from '../src/lib/prisma';

async function main() {
  const leads = await prisma.leadEngineItem.findMany({
    select: {
      id: true,
      leadCode: true,
      companyName: true,
      phone: true,
      whatsappPhone: true,
      socialLinks: true,
      rawIntelligence: true,
    }
  });

  console.log(`Found ${leads.length} leads in DB:`);
  for (const l of leads) {
    const sl: any = l.socialLinks || {};
    const labeledPhones = sl.allLabeledPhones || [];
    const raw: any = l.rawIntelligence || {};
    console.log(`\n[${l.leadCode}] ${l.companyName}:`);
    console.log(`  - Primary Phone (lead.phone): ${l.phone}`);
    console.log(`  - WhatsApp Phone (lead.whatsappPhone): ${l.whatsappPhone}`);
    console.log(`  - Total Labeled Phones in socialLinks: ${labeledPhones.length}`);
    labeledPhones.forEach((p: any, idx: number) => {
      console.log(`     #${idx + 1}: ${p.number} (${p.label || 'No label'} | Source: ${p.source || 'N/A'} | Verified: ${p.isVerifiedDirect})`);
    });
    if (sl.dataSources?.phone) {
      console.log(`  - Phone Data Source Note: ${sl.dataSources.phone}`);
    }
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
