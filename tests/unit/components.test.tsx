import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import type { User } from 'firebase/auth';
import { MemoryRouter, useLocation } from 'react-router-dom';

const mockNavigateProtected = vi.fn();

vi.mock('../../src/firebase', () => ({
  auth: {},
  db: {},
}));

vi.mock('../../src/services/kvkkService', () => ({
  exportUserPersonalDataJson: vi.fn().mockResolvedValue(undefined),
  deleteUserAccountAndData: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../src/contexts/AuthContext', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../src/contexts/AuthContext')>();
  return {
    ...actual,
    useAuth: () => ({
      navigateProtected: mockNavigateProtected,
    }),
  };
});

import '../../src/i18n';
import KvkkPage from '../../src/KvkkPage';
import LoginPage from '../../src/LoginPage';
import MobileBottomNav from '../../src/components/MobileBottomNav';
import RoutineDetailModal from '../../src/components/explore/RoutineDetailModal';

describe('Component UI & Form Validation Tests', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('KvkkPage displays collected-data table and prompts unauthenticated visitors to log in', () => {
    const onGoToLogin = vi.fn();
    render(
      <KvkkPage
        currentUser={null}
        userRole="kullanici"
        onGoHome={vi.fn()}
        onGoToLogin={onGoToLogin}
        onGoToProfile={vi.fn()}
      />
    );

    expect(
      screen.getByText('KVKK Aydınlatma Metni ve Veri Hakları')
    ).toBeInTheDocument();
    expect(screen.getByText('Kimlik ve İletişim')).toBeInTheDocument();
    expect(screen.getByText('Fiziksel & Performans')).toBeInTheDocument();

    const loginBtn = screen.getByRole('button', { name: 'Giriş Yap' });
    fireEvent.click(loginBtn);
    expect(onGoToLogin).toHaveBeenCalledTimes(1);
  });

  it('KvkkPage requires typing SIL before confirming account deletion for standard members', async () => {
    const mockUser = { uid: 'user_123', email: 'uye@example.com' } as User;
    render(
      <KvkkPage
        currentUser={mockUser}
        userRole="kullanici"
        onGoHome={vi.fn()}
        onGoToLogin={vi.fn()}
        onGoToProfile={vi.fn()}
      />
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Hesabımı ve Verilerimi Kalıcı Sil/i })
    );
    const confirmInput = screen.getByLabelText('Hesap silme onayı');
    fireEvent.change(confirmInput, { target: { value: 'YANLIS' } });
    fireEvent.click(
      screen.getByRole('button', { name: 'Hesabımı Kalıcı Olarak Sil' })
    );

    expect(
      await screen.findByText('Onaylamak için kutucuğa büyük harflerle SIL yazın.')
    ).toBeInTheDocument();
  });

  it('LoginPage validates empty fields with Zod/react-hook-form and toggles password visibility', async () => {
    render(
      <LoginPage
        onSuccess={vi.fn()}
        onGoToRegister={vi.fn()}
        onForgotPassword={vi.fn()}
      />
    );

    const passwordInput = screen.getByLabelText('Şifre');
    expect(passwordInput).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Şifreyi göster' }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    fireEvent.click(screen.getByRole('button', { name: 'Giriş yap' }));

    await waitFor(() => {
      expect(
        screen.getByText('Lütfen e-posta adresinizi girin.')
      ).toBeInTheDocument();
      expect(screen.getByText('Lütfen şifrenizi girin.')).toBeInTheDocument();
    });
  });

  it('RoutineDetailModal masks author email and copies deep link /rutin/:id', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    render(
      <RoutineDetailModal
        routine={{
          id: 'routine-42',
          userId: 'u1',
          authorName: 'zeynep.demir@example.com',
          title: 'Full Body Başlangıç',
          durationMin: 40,
          targetDays: 3,
          category: 'Kuvvet',
          equipments: ['Chest Press', 'Lat Pulldown'],
          steps: ['5 dk ısınma', '3 set itiş ve çekiş'],
          likesCount: 5,
          status: 'yayında',
        }}
        isLiked={false}
        isLiking={false}
        isAuthenticated={true}
        showLoginNotice={false}
        onClose={vi.fn()}
        onToggleLike={vi.fn()}
      />
    );

    expect(screen.getByText('Zeynep D.')).toBeInTheDocument();
    expect(screen.getByText('Full Body Başlangıç')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Bağlantıyı Kopyala/i }));

    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(
        expect.stringMatching(/\/rutin\/routine-42$/)
      );
    });
  });

  it('RoutineDetailModal closes on Escape key via useAccessibleModal focus trap', () => {
    const onClose = vi.fn();
    render(
      <RoutineDetailModal
        routine={{
          id: 'routine-esc',
          userId: 'u1',
          authorName: 'Ahmet Yılmaz',
          title: 'Üst Vücut Rutini',
          durationMin: 45,
          targetDays: 4,
          category: 'Kuvvet',
          equipments: ['Lat Pulldown'],
          steps: ['4x10 Lat Pulldown'],
          likesCount: 2,
          status: 'yayında',
        }}
        isLiked={false}
        isLiking={false}
        isAuthenticated={false}
        showLoginNotice={false}
        onClose={onClose}
        onToggleLike={vi.fn()}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('MobileBottomNav renders 5 quick tabs, marks active route, navigates and delegates protected workouts tab', () => {
    function LocationProbe() {
      const loc = useLocation();
      return <div data-testid="loc-probe">{loc.pathname}</div>;
    }

    render(
      <MemoryRouter initialEntries={['/']}>
        <LocationProbe />
        <MobileBottomNav />
      </MemoryRouter>
    );

    const nav = screen.getByRole('navigation', { name: 'Mobil alt gezinme' });
    expect(nav).toBeInTheDocument();

    const homeBtn = screen.getByRole('button', { name: 'Ana Sayfa' });
    const exploreBtn = screen.getByRole('button', { name: 'Keşfet' });
    const workoutsBtn = screen.getByRole('button', { name: 'Antrenmanlarım' });
    const classesBtn = screen.getByRole('button', { name: 'Ders Programı' });
    const membershipBtn = screen.getByRole('button', { name: 'Üyelik & QR' });

    expect(homeBtn).toHaveAttribute('aria-current', 'page');
    expect(exploreBtn).not.toHaveAttribute('aria-current');

    fireEvent.click(exploreBtn);
    expect(screen.getByTestId('loc-probe')).toHaveTextContent('/kesfet');
    expect(exploreBtn).toHaveAttribute('aria-current', 'page');

    fireEvent.click(classesBtn);
    expect(screen.getByTestId('loc-probe')).toHaveTextContent('/ders-programi');

    fireEvent.click(membershipBtn);
    expect(screen.getByTestId('loc-probe')).toHaveTextContent('/uyelik');

    fireEvent.click(workoutsBtn);
    expect(mockNavigateProtected).toHaveBeenCalledWith('my-workouts');
  });
});
