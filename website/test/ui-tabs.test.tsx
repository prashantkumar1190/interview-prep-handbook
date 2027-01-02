// @vitest-environment jsdom
import {test, expect, afterEach, vi} from 'vitest';
import React, {useState} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {render, screen, fireEvent, cleanup} from '@testing-library/react';
import {Tabs, SegmentedControl} from '../src/components/ui';

afterEach(cleanup);

const tabs = [
  {id: 'a', label: 'First', content: <p>alpha panel</p>},
  {id: 'b', label: 'Second', content: <p>beta panel</p>},
  {id: 'c', label: 'Third', content: <p>gamma panel</p>},
];

function Demo() {
  const [selected, setSelected] = useState('a');
  return <Tabs label="Demo" tabs={tabs} selected={selected} onSelect={setSelected} />;
}

const selectedTab = () => screen.getByRole('tab', {selected: true});

test('server markup holds every panel', () => {
  const html = renderToStaticMarkup(<Demo />);
  for (const text of ['alpha panel', 'beta panel', 'gamma panel']) expect(html).toContain(text);
});

test('arrows, Home and End move the selection and the focus', () => {
  render(<Demo />);
  const press = (key: string, name: string) => {
    fireEvent.keyDown(selectedTab(), {key});
    expect(selectedTab().textContent).toBe(name);
    expect(document.activeElement).toBe(selectedTab());
  };
  press('ArrowRight', 'Second');
  press('End', 'Third');
  press('ArrowRight', 'First');
  press('ArrowLeft', 'Third');
  press('Home', 'First');
});

test('modifier+arrow is left to the browser (Alt+Left is Back)', () => {
  render(<Demo />);
  for (const mod of ['altKey', 'ctrlKey', 'metaKey']) {
    for (const key of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) {
      const unhandled = fireEvent.keyDown(selectedTab(), {key, [mod]: true});
      expect(unhandled, `${mod}+${key}`).toBe(true); // not preventDefault-ed
      expect(selectedTab().textContent).toBe('First');
    }
  }
});

test('each panel is labelled by its tab and only the selected one is shown', () => {
  const {container} = render(<Demo />);
  const panels = [...container.querySelectorAll<HTMLElement>('[role=tabpanel]')];
  expect(panels.map((p) => p.hidden)).toEqual([false, true, true]);
  for (const p of panels) expect(document.getElementById(p.getAttribute('aria-labelledby')!)!.getAttribute('aria-controls')).toBe(p.id);
});

test('a selection matching no tab falls back to the first tab', () => {
  const onSelect = vi.fn();
  const {container} = render(<Tabs label="Demo" tabs={tabs} selected="nope" onSelect={onSelect} />);
  expect(selectedTab().textContent).toBe('First');
  expect(selectedTab().tabIndex).toBe(0);
  expect([...container.querySelectorAll<HTMLElement>('[role=tabpanel]')].map((p) => p.hidden)).toEqual([false, true, true]);
  fireEvent.keyDown(selectedTab(), {key: 'ArrowRight'});
  expect(onSelect).toHaveBeenCalledWith('b');
});

test('multi SegmentedControl toggles values in and out of the set', () => {
  function Multi() {
    const [value, setValue] = useState(new Set<'x' | 'y'>());
    return <SegmentedControl label="Level" multi value={value} onChange={(v) => setValue(v as Set<'x' | 'y'>)}
      options={[{value: 'x', label: 'X'}, {value: 'y', label: 'Y'}]} />;
  }
  render(<Multi />);
  const pressed = () => screen.queryAllByRole('button', {pressed: true}).map((b) => b.textContent);
  fireEvent.click(screen.getByText('X'));
  fireEvent.click(screen.getByText('Y'));
  expect(pressed()).toEqual(['X', 'Y']);
  fireEvent.click(screen.getByText('X'));
  expect(pressed()).toEqual(['Y']);
});
