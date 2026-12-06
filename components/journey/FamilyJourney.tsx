'use client';
import Journey, { type JourneyProps } from './Journey';
import { useLive } from '../live/useLive';

/** The family link (?g=): the graduate's journey plus live "where is my graduate now" from the stage queue. */
export default function FamilyJourney(p: JourneyProps) {
  const { live } = useLive();
  return <Journey {...p} live={live} family />;
}
