import { BANK, PHASES } from '../../../lib/bank.js';
import { NextResponse } from 'next/server';

export const dynamic = 'force-static';
export const GET = () => NextResponse.json({ bank: BANK, phases: PHASES }, { headers: { 'Cache-Control': 'public, max-age=3600' } });
