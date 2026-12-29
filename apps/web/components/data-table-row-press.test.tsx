// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
const { DataTable } = await import('../../../packages/ui/src/components/data-table/data-table');

it('activates plain cells with the current row handler and leaves nested controls to handle clicks', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const firstHandler = vi.fn();
  const nextHandler = vi.fn();
  const buttonHandler = vi.fn();
  const linkHandler = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
  const row = { id: 'client', label: 'Demo client' };
  const render = (currentRow: typeof row, onRowPress?: (value: typeof row) => void) =>
    act(() =>
      root.render(
        <DataTable
          caption="Clients"
          regionLabel="Roster table"
          columns={[{ key: 'name', header: 'Name', width: 160, render: (value) => value.label }]}
          rows={[currentRow]}
          rowKey={(value) => value.id}
          sort={{ key: 'name', direction: 'ascending' }}
          onSortChange={vi.fn()}
          quickActions={() => (
            <>
              <a href="#client" onClick={linkHandler}>
                <span>Open client</span>
              </a>
              <button type="button" onClick={buttonHandler}>
                <svg aria-hidden="true">
                  <path d="M0 0h1" />
                </svg>
                Check in
              </button>
            </>
          )}
          {...(onRowPress ? { onRowPress } : {})}
        />,
      ),
    );
  const click = (target: EventTarget) =>
    act(() => {
      target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    });

  try {
    render(row, firstHandler);
    const cell = host.querySelector('tbody td');
    if (!cell) throw new Error('Missing plain table cell');
    click(cell);
    expect(firstHandler).toHaveBeenCalledExactlyOnceWith(row);

    const updatedRow = { ...row, label: 'Updated client' };
    render(updatedRow, nextHandler);
    const text = cell.firstChild;
    const linkChild = host.querySelector('tbody a span');
    const button = host.querySelector('tbody button');
    const buttonIcon = button?.querySelector('path');
    if (!text || !linkChild || !button || !buttonIcon) throw new Error('Missing row content');

    click(text);
    click(linkChild);
    click(buttonIcon);
    expect(linkHandler).toHaveBeenCalledTimes(1);

    const frame = host.appendChild(document.createElement('iframe'));
    if (!frame.contentDocument) throw new Error('Missing iframe document');
    const svg = frame.contentDocument.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = frame.contentDocument.createElementNS(svg.namespaceURI, 'path');
    svg.append(path);
    button.append(svg);
    expect(path).not.toBeInstanceOf(Element);
    click(path);
    expect(buttonHandler).toHaveBeenCalledTimes(2);
    expect(nextHandler).toHaveBeenCalledExactlyOnceWith(updatedRow);

    cell.append(svg);
    click(path);
    svg.remove();
    expect(nextHandler.mock.calls).toEqual([[updatedRow], [updatedRow]]);
    expect(firstHandler).toHaveBeenCalledTimes(1);

    render(updatedRow);
    click(cell);
    click(buttonIcon);
    expect(nextHandler).toHaveBeenCalledTimes(2);
    expect(buttonHandler).toHaveBeenCalledTimes(3);
  } finally {
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
