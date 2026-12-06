'use client';
import { Component, type ReactNode } from 'react';

/** If a heavy part (3D, map) crashes on a weak device, show the light fallback instead of a broken page. */
export default class SafeBoundary extends Component<{ fallback: ReactNode; children: ReactNode; onError?: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError?.(); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}
