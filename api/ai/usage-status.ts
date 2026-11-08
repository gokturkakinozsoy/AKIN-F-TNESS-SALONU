import {
  verifyFirebaseAuthUser,
  getTodayString,
  getUserDailyCount,
  DAILY_LIMIT,
} from '../_lib/aiHelpers';

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Yalnızca GET istekleri desteklenir.' });
  }

  const authUser = verifyFirebaseAuthUser(req);
  if (!authUser) {
    return res.status(401).json({
      error: 'Yapay zekâ özelliğini kullanabilmek için lütfen giriş yapın.',
      requiresAuth: true,
    });
  }

  const todayStr = getTodayString();
  const usedToday = getUserDailyCount(authUser.uid, todayStr);
  const remaining = Math.max(0, DAILY_LIMIT - usedToday);

  return res.status(200).json({
    dailyLimit: DAILY_LIMIT,
    usedToday,
    remaining,
    isLimitReached: usedToday >= DAILY_LIMIT,
    today: todayStr,
  });
}
