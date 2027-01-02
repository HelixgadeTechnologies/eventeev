import { NextRequest, NextResponse } from 'next/server';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'https://eventeevapi.onrender.com';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rememberMe = Boolean(body.rememberMe);
    
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: body.email,
        password: body.password,
        rememberMe,
      }),
    });

    const text = await response.text();
    let data: any = {};
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: response.statusText || 'Upstream server error' };
    }

    if (response.ok && data.token) {
      const res = NextResponse.json(data);
      const cookieOptions: {
        httpOnly: boolean;
        secure: boolean;
        sameSite: 'strict';
        path: string;
        maxAge?: number;
      } = {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/',
      };

      if (rememberMe) {
        cookieOptions.maxAge = 60 * 60 * 24 * 30; // 30 days
      }

      res.cookies.set('x-auth-token', data.token, cookieOptions);
      return res;
    }

    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}
