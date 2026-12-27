import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/AuthContext';
import { useForm } from '@/hooks/useForm';
import { saveContactPhone } from '@/services/profileService';
import { phone, required } from '@/utils/validation';
import { Button } from './Button';
import { FormErrorBanner, FormField } from './FormField';

const rules = { phone: [required('Ingresa un teléfono de contacto.'), phone()] };

/** Solicitar el contacto solo si falta. No montar el formulario de tarjeta mientras se guarda. */
export function ContactPhone({ children }: { children: ReactNode }) {
  const { profile, session, refreshProfile } = useAuth();
  const form = useForm({ phone: '' }, rules);
  const [savedFor, setSavedFor] = useState<string | null>(null);
  const userId = session?.user.id;
  const current = profile?.id === userId ? profile?.phone?.trim() : null;
  const hasPhone = current && current.replace(/\D/g, '').length >= 10 && !phone()(current, {});
  if (userId && (savedFor === userId || hasPhone)) return <>{children}</>;

  function save() {
    form.submit(async (values) => {
      if (!userId) return 'Inicia sesión para continuar.';
      const digits = values.phone.replace(/\D/g, '');
      if (digits.length < 10) return 'Ingresa al menos 10 dígitos.';
      const error = await saveContactPhone(userId, (values.phone.trim().startsWith('+') ? '+' : '') + digits);
      if (error) return error;
      setSavedFor(userId);
      await refreshProfile();
      return null;
    });
  }

  return (
    <View style={{ gap: Spacing.three }}>
      <FormField label="Teléfono de contacto" placeholder="099 123 4567" keyboardType="phone-pad"
        autoComplete="tel" maxLength={15} editable={!form.submitting}
        hint="Lo guardaremos en tu perfil para coordinar las reservas." {...form.field('phone')} />
      {form.submitError ? <FormErrorBanner message={form.submitError} onRetry={save} retrying={form.submitting} /> : null}
      <Button label="Guardar teléfono y continuar" loading={form.submitting} onPress={save} />
    </View>
  );
}
