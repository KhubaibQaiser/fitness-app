import { describe, expect, it } from 'vitest';
import type { IntakeDetails } from '@gymos/core';
import { consentFormSections } from '../src/consent-form-rows';

const DETAILS: IntakeDetails = {
  studio: 'Pilot Studio',
  name: 'Sara Ahmed',
  sex: 'F',
  dob: '1994-03-14',
  phone: null,
  email: 'sara@example.com',
  heightCm: 165,
  activityLevel: 1.55,
  medicalFlags: { conditions: ['Asthma', 'Knee pain'], physicianClearanceRequired: true },
  weightKg: 72.4,
  measurements: { waistCm: 84, armLeftCm: 30, armRightCm: 30.5 },
  goal: { preset: 'LOSE', rate: 'STANDARD', startWeightKg: 72.4, targetWeightKg: 64 },
  restrictions: [
    { type: 'ALLERGY_SEVERE', code: 'allergen:peanut' },
    { type: 'INTOLERANCE', code: 'allergen:milk' },
    { type: 'DISLIKE', code: 'okra' },
  ],
};

const rowsOf = (details: IntakeDetails, title: string) =>
  Object.fromEntries(consentFormSections(details).find((s) => s.title === title)?.rows ?? []);

describe('the consent form rows', () => {
  it('names the client and says what was not given', () => {
    expect(rowsOf(DETAILS, 'Client')).toEqual({
      'Full name': 'Sara Ahmed',
      'Date of birth': '14 Mar 1994',
      Gender: 'Female',
      Phone: 'Not given',
      Email: 'sara@example.com',
    });
  });
  it('lists only the measurements that were taken', () => {
    expect(rowsOf(DETAILS, 'Body')).toEqual({
      Height: '165 cm',
      Weight: '72.4 kg',
      Waist: '84 cm',
      'Arm, left': '30 cm',
      'Arm, right': '30.5 cm',
      'Activity level': 'Moderate',
    });
  });
  it("uses the app's words for the goal", () => {
    expect(rowsOf(DETAILS, 'Goal')).toEqual({
      Goal: 'Lose weight',
      Pace: 'Standard',
      'Start weight': '72.4 kg',
      'Target weight': '64 kg',
    });
    expect(rowsOf({ ...DETAILS, goal: null }, 'Goal')).toEqual({ Goal: 'Not set' });
  });
  it('declares conditions, clearance, pregnancy and allergies, but not dislikes', () => {
    expect(rowsOf(DETAILS, 'Health declaration')).toEqual({
      Conditions: 'Asthma, Knee pain',
      'Physician clearance': 'Required',
      Pregnant: 'Not recorded',
      Allergies: 'Peanut (severe), Milk (intolerance)',
    });
  });
  it('says no to pregnancy only when that was the answer', () => {
    const answered = (pregnant: boolean) =>
      rowsOf({ ...DETAILS, medicalFlags: { pregnant } }, 'Health declaration').Pregnant;
    expect(answered(false)).toBe('No');
    expect(answered(true)).toBe('Yes');
  });
  it('never presents a missing answer as a no, and asks a man nothing about pregnancy', () => {
    expect(
      rowsOf({ ...DETAILS, sex: 'M', medicalFlags: null, restrictions: [] }, 'Health declaration'),
    ).toEqual({
      Conditions: 'None recorded',
      'Physician clearance': 'Not recorded',
      Allergies: 'None recorded',
    });
  });
});
