
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  signInWithPopup,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  ArrowRight,
  CheckCircle2,
  Command,
  Fingerprint,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

import Shell from '../components/Shell';
import {
  auth,
  db,
  firebaseConfigured,
  googleProvider,
} from '../lib/firebase';

export default function Login() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleLogin = async () => {
    if (loading) return;

    setLoading(true);
    setError('');

    try {
      if (!firebaseConfigured) {
        throw new Error(
          'Firebase belum terkonfigurasi pada deployment ini.',
        );
      }

      if (!auth || !db) {
        throw new Error(
          'Firebase Authentication atau Firestore tidak tersedia.',
        );
      }

      const result = await signInWithPopup(auth, googleProvider);
      const user: User = result.user;
      const userRef = doc(db, 'users', user.uid);
      const userSnapshot = await getDoc(userRef);

      const profileData = {
        uid: user.uid,
        displayName: user.displayName ?? '',
        email: user.email ?? '',
        photoURL: user.photoURL ?? '',
        updatedAt: serverTimestamp(),
      };

      if (userSnapshot.exists()) {
        await setDoc(userRef, profileData, { merge: true });
      } else {
        await setDoc(userRef, {
          ...profileData,
          role: 'user',
          createdAt: serverTimestamp(),
        });
      }

      navigate('/dashboard', { replace: true });
    } catch (error: unknown) {
      console.error('LOGIN ERROR:', error);
      setError(getFirebaseErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Shell>
      <main className="ss-feature-page min-h-screen px-4 pb-20 pt-28 sm:px-7 lg:px-10">
        <div className="mx-auto grid max-w-6xl overflow-hidden rounded-2xl border border-white/10 bg-[#151b18] lg:min-h-[650px] lg:grid-cols-[1.05fr_.95fr]">
          <section className="relative flex flex-col justify-between overflow-hidden border-b border-white/10 p-6 sm:p-10 lg:border-b-0 lg:border-r lg:p-12">
            <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border border-[#c6df75]/10"/>
            <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full border border-[#c6df75]/15"/>
            <div className="relative">
              <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.2em] text-[#c6df75]"><Command size={14}/> ScriptStation / Account</div>
              <h1 className="mt-12 max-w-lg text-4xl font-semibold leading-[1.04] tracking-[-.055em] text-white sm:text-6xl">Satu akun.<br/><span className="text-[#c6df75]">Seluruh workspace.</span></h1>
              <p className="mt-6 max-w-md text-sm leading-6 text-zinc-400 sm:text-base">Masuk untuk mengelola kontribusi, menyimpan aktivitas, dan ikut berpartisipasi di ruang komunitas ScriptStation.</p>
            </div>
            <div className="relative mt-12 grid gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10 sm:grid-cols-3">
              {[['01','Discover','Scripts & tools'],['02','Contribute','Share resources'],['03','Connect','Community rooms']].map(([n,t,d])=><div key={n} className="bg-[#111715] p-4"><p className="font-mono text-[10px] text-[#c6df75]">{n}</p><p className="mt-3 text-sm font-semibold text-white">{t}</p><p className="mt-1 text-[11px] text-zinc-500">{d}</p></div>)}
            </div>
            <div className="relative mt-8 flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-zinc-600"><span className="h-1.5 w-1.5 rounded-full bg-[#c6df75]"/> Developer community workspace</div>
          </section>
          <section className="flex items-center justify-center p-5 sm:p-10 lg:p-12">
            <div className="w-full max-w-md">
              <div className="flex items-center justify-between gap-4"><div><p className="font-mono text-[10px] uppercase tracking-[.2em] text-[#c6df75]">Authentication</p><h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Selamat datang kembali.</h2></div><div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-[#c6df75]/20 bg-[#c6df75]/10 text-[#c6df75]"><Fingerprint size={22}/></div></div>
              <p className="mt-3 text-sm leading-6 text-zinc-400">Gunakan akun Google untuk melanjutkan ke workspace-mu.</p>
              {!firebaseConfigured&&<div role="alert" className="mt-6 rounded-lg border border-amber-400/20 bg-amber-400/[.06] p-3"><p className="text-sm font-semibold text-amber-200">Firebase belum aktif</p><p className="mt-1 text-xs leading-5 text-amber-100/70">Konfigurasi Firebase belum tersedia pada deployment ini.</p></div>}
              {error&&<div role="alert" className="mt-6 rounded-lg border border-red-400/20 bg-red-400/[.06] p-3"><p className="text-sm font-semibold text-red-200">Login tidak berhasil</p><p className="mt-1 break-words text-xs leading-5 text-red-100/75">{error}</p></div>}
              <button type="button" onClick={handleGoogleLogin} disabled={loading||!firebaseConfigured} className="mt-8 flex min-h-14 w-full items-center justify-center gap-3 rounded-xl bg-[#c6df75] px-5 text-sm font-bold text-[#11150b] transition hover:bg-[#d7ee91] disabled:cursor-not-allowed disabled:opacity-50">{loading?<><Loader2 size={18} className="animate-spin"/>Menghubungkan akun...</>:<><GoogleIcon/>Lanjutkan dengan Google<ArrowRight size={17} className="ml-auto"/></>}</button>
              <div className="mt-6 space-y-3 border-t border-white/10 pt-6">
                <div className="flex items-start gap-3"><ShieldCheck size={17} className="mt-0.5 shrink-0 text-[#c6df75]"/><div><p className="text-xs font-semibold text-zinc-200">Autentikasi terkelola</p><p className="mt-1 text-xs leading-5 text-zinc-500">Proses masuk ditangani oleh Firebase Authentication.</p></div></div>
                <div className="flex items-start gap-3"><LockKeyhole size={17} className="mt-0.5 shrink-0 text-[#c6df75]"/><div><p className="text-xs font-semibold text-zinc-200">Profil tersinkron</p><p className="mt-1 text-xs leading-5 text-zinc-500">Data profil diperbarui setelah login berhasil.</p></div></div>
              </div>
              <Link to="/" className="mt-8 inline-flex min-h-10 items-center gap-2 text-xs text-zinc-500 transition hover:text-white"><ArrowRight size={14} className="rotate-180"/> Kembali ke beranda</Link>
            </div>
          </section>
        </div>
      </main>
    </Shell>
  );
}

function Feature({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-white/[0.06] bg-white/[0.025] p-4">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-violet-300/10 bg-violet-400/[0.08] text-violet-300">
        {icon}
      </div>

      <div>
        <p className="text-sm font-medium text-zinc-200">
          {title}
        </p>
        <p className="mt-1 text-xs leading-5 text-zinc-500">
          {description}
        </p>
      </div>
    </div>
  );
}

function getFirebaseErrorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const firebaseError = error as {
      code?: string;
      message?: string;
    };

    const code = firebaseError.code ?? '';
    const message = firebaseError.message ?? '';

    switch (code) {
      case 'auth/unauthorized-domain':
        return 'Domain Vercel belum diizinkan di Firebase Authentication → Authorized domains.';

      case 'auth/operation-not-allowed':
        return 'Google Authentication belum diaktifkan di Firebase.';

      case 'auth/popup-blocked':
        return 'Popup Google diblokir browser. Izinkan popup lalu coba lagi.';

      case 'auth/popup-closed-by-user':
        return 'Popup Google ditutup sebelum proses login selesai.';

      case 'auth/cancelled-popup-request':
        return 'Permintaan login dibatalkan karena ada popup lain.';

      case 'auth/network-request-failed':
        return 'Koneksi ke Firebase gagal. Periksa koneksi internetmu.';

      case 'auth/account-exists-with-different-credential':
        return 'Email tersebut sudah terdaftar dengan metode login berbeda.';

      case 'permission-denied':
      case 'firestore/permission-denied':
        return 'Firestore menolak akses. Periksa Firestore Rules yang aktif.';

      default:
        if (message) {
          return `${code ? `${code}: ` : ''}${message}`;
        }
    }
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'Terjadi kesalahan yang tidak diketahui.';
}

function GoogleIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5 shrink-0"
    >
      <path
        fill="#4285F4"
        d="M21.35 12.23c0-.74-.07-1.45-.21-2.13H12v4.03h5.24a4.48 4.48 0 0 1-1.94 2.94v2.44h3.14c1.84-1.69 2.91-4.18 2.91-7.28Z"
      />
      <path
        fill="#34A853"
        d="M12 21.99c2.63 0 4.84-.87 6.45-2.35l-3.14-2.44c-.87.58-1.98.92-3.31.92-2.54 0-4.69-1.72-5.46-4.03H3.3a9.75 9.75 0 0 0 8.7 5.99Z"
      />
      <path
        fill="#FBBC05"
        d="M6.54 14.09a5.86 5.86 0 0 1 0-4.18V7.39H3.3a9.75 9.75 0 0 0 0 9.22l3.24-2.52Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.88c1.43 0 2.72.49 3.73 1.45l2.8-2.8C16.84 2.91 14.63 2 12 2a9.75 9.75 0 0 0-8.7 5.39l3.24 2.52C7.31 7.6 9.46 5.88 12 5.88Z"
      />
    </svg>
  );
}