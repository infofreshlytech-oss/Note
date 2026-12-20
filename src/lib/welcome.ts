import type { JSONContent } from '@tiptap/react';
import type { Note } from './types';
import { uid } from './id';
import { plainTextFromDoc } from './text';

const WELCOME_CONTENT: JSONContent = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'Everything you write here stays on this device and is saved automatically as you type. This short note shows what Notepad can do — edit it, or delete it and make the space your own.',
        },
      ],
    },
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'A few things to try' }] },
    {
      type: 'bulletList',
      content: [
        {
          type: 'listItem',
          content: [
            {
              type: 'paragraph',
              content: [
                { type: 'text', text: 'Select text and use the toolbar to make it ' },
                { type: 'text', marks: [{ type: 'bold' }], text: 'bold' },
                { type: 'text', text: ', ' },
                { type: 'text', marks: [{ type: 'italic' }], text: 'italic' },
                { type: 'text', text: ', ' },
                { type: 'text', marks: [{ type: 'underline' }], text: 'underlined' },
                { type: 'text', text: ' or ' },
                { type: 'text', marks: [{ type: 'strike' }], text: 'crossed out' },
                { type: 'text', text: '.' },
              ],
            },
          ],
        },
        {
          type: 'listItem',
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: 'Organise notes with folders and tags — use the controls just below the note title.',
                },
              ],
            },
          ],
        },
        {
          type: 'listItem',
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: 'Pin important notes, archive the ones you want out of the way, and find anything with search.',
                },
              ],
            },
          ],
        },
      ],
    },
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Make it yours' }] },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Open ' },
        { type: 'text', marks: [{ type: 'bold' }], text: 'Settings' },
        {
          type: 'text',
          text: ' to switch between light, dark and system themes, change the editor text size and typeface, or export a backup of all your notes. You can also ',
        },
        {
          type: 'text',
          marks: [
            {
              type: 'link',
              attrs: {
                href: 'https://www.markdownguide.org/basic-syntax/',
                target: '_blank',
                rel: 'noopener noreferrer nofollow',
              },
            },
          ],
          text: 'add links like this one',
        },
        { type: 'text', text: '.' },
      ],
    },
    {
      type: 'blockquote',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Good writing is clear thinking made visible.' }] },
      ],
    },
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Shortcuts worth knowing' }] },
    {
      type: 'taskList',
      content: [
        {
          type: 'taskItem',
          attrs: { checked: true },
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Press Ctrl + N (or Cmd + N on a Mac) to start a new note' }],
            },
          ],
        },
        {
          type: 'taskItem',
          attrs: { checked: true },
          content: [
            { type: 'paragraph', content: [{ type: 'text', text: 'Press Ctrl + F to jump straight to search' }] },
          ],
        },
        {
          type: 'taskItem',
          attrs: { checked: false },
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Create a folder or a tag from the sidebar to get organised' }],
            },
          ],
        },
        {
          type: 'taskItem',
          attrs: { checked: false },
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Export a backup now and then so your notes are safe' }],
            },
          ],
        },
      ],
    },
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'Your notes live in this browser using IndexedDB. Clearing your browser data removes them, so export a backup from Settings from time to time.',
        },
      ],
    },
  ],
};

/** The single note that greets first-time users. */
export function createWelcomeNote(): Note {
  const now = Date.now();
  const content = JSON.parse(JSON.stringify(WELCOME_CONTENT)) as JSONContent;
  return {
    id: uid(),
    title: 'Welcome to Notepad',
    content,
    plainText: plainTextFromDoc(content),
    folderId: null,
    tagIds: [],
    pinned: false,
    archived: false,
    trashedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}
