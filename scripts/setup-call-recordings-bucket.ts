import fs from 'fs';

async function main() {
  let url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://mwvbjdifhphfpvrnqqhs.supabase.co';
  let key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!key && fs.existsSync('.env')) {
    const content = fs.readFileSync('.env', 'utf-8');
    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      if (trimmed.startsWith('SUPABASE_SERVICE_ROLE_KEY=')) {
        key = trimmed.split('=')[1].replace(/^["']|["']$/g, '').trim();
      }
      if (trimmed.startsWith('NEXT_PUBLIC_SUPABASE_URL=')) {
        url = trimmed.split('=')[1].replace(/^["']|["']$/g, '').trim();
      }
    }
  }

  if (!key) {
    throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY');
  }

  // 1. Create or ensure 'call-recordings' bucket
  const bucketRes = await fetch(`${url}/storage/v1/bucket`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      id: 'call-recordings',
      name: 'call-recordings',
      public: true,
      file_size_limit: 52428800, // 50 MB
      allowed_mime_types: [
        'audio/mp4',
        'audio/m4a',
        'audio/x-m4a',
        'audio/mpeg',
        'audio/mp3',
        'audio/wav',
        'audio/aac',
        'audio/amr',
        'audio/3gpp',
        'audio/ogg'
      ],
    }),
  });

  const bucketData = await bucketRes.json();
  console.log('Create Bucket Response:', bucketRes.status, bucketData);

  // 2. Test upload a small test file
  const testBuffer = Buffer.from('test audio stream header');
  const uploadRes = await fetch(`${url}/storage/v1/object/call-recordings/test_probe.m4a`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'audio/m4a',
      'x-upsert': 'true',
    },
    body: testBuffer,
  });

  console.log('Test Upload Status:', uploadRes.status);
  const uploadData = await uploadRes.json();
  console.log('Test Upload Response:', uploadData);

  const publicUrl = `${url}/storage/v1/object/public/call-recordings/test_probe.m4a`;
  console.log('Public URL:', publicUrl);
}

main().catch(console.error);
