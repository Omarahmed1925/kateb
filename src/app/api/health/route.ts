import { NextResponse } from 'next/server';
import { supabase } from '@/lib/db/client';

export async function GET(): Promise<NextResponse> {
  try {
    // Test Supabase connection
    const { error } = await supabase.from('users').select('id', { count: 'exact', head: true });

    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      db: 'connected',
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        status: 'error',
        timestamp: new Date().toISOString(),
        db: 'error',
        error: error?.message || 'Unknown error',
      },
      { status: 503 }
    );
  }
}

