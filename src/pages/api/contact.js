import { RESEND_API_KEY, CONTACT_TO_EMAIL, FROM_EMAIL } from 'astro:env/server';
import { Resend } from 'resend';

export const prerender = false;

const readText = (formData, key) => {
  const value = formData.get(key);
  return typeof value === 'string' ? value.trim() : '';
};

const redirectTo = (redirect, path) => redirect(path, 303);

export async function POST({ request, redirect }) {
  let formData;
  try {
    formData = await request.formData();
  } catch {
    return redirectTo(redirect, '/error');
  }

  // Bots often fill this off-screen field; human submissions leave it blank.
  if (readText(formData, 'website')) return redirectTo(redirect, '/thanks');

  const name = readText(formData, 'name');
  const email = readText(formData, 'email');
  const category = readText(formData, 'category');
  const subject = readText(formData, 'subject').replace(/[\r\n]+/g, ' ');
  const message = readText(formData, 'message');
  const validCategories = new Set([
    'Travel planning',
    'Culture and heritage',
    'Accessibility',
    'Visitor feedback',
    'Other',
  ]);
  const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  if (
    name.length < 2 || name.length > 100 ||
    email.length > 254 || !emailLooksValid ||
    !validCategories.has(category) ||
    subject.length < 3 || subject.length > 150 ||
    message.length < 10 || message.length > 2000
  ) {
    return redirectTo(redirect, '/error');
  }

  if (!RESEND_API_KEY || !CONTACT_TO_EMAIL) {
    console.error('Contact form is unavailable: RESEND_API_KEY or CONTACT_TO_EMAIL is missing.');
    return redirectTo(redirect, '/error');
  }

  try {
    const resend = new Resend(RESEND_API_KEY);
    const { error } = await resend.emails.send({
      from: FROM_EMAIL || 'Aklan Visitor Guide <onboarding@resend.dev>',
      to: CONTACT_TO_EMAIL,
      replyTo: email,
      subject: `[Aklan visitor inquiry] ${subject}`,
      text: `Name: ${name}\nEmail: ${email}\nCategory: ${category}\nSubject: ${subject}\n\n${message}`,
    });

    if (error) {
      console.error('Resend could not send the contact form email:', error);
      return redirectTo(redirect, '/error');
    }
  } catch (error) {
    console.error('Contact form email failed:', error);
    return redirectTo(redirect, '/error');
  }

  return redirectTo(redirect, '/thanks');
}