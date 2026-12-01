import { POST as jobsPost } from '../jobs/route';

export async function POST(req: Request) {
  return jobsPost(req);
}
