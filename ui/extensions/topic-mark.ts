import type { Editor } from '@tiptap/core';
import type { TagEntry } from '@/domain/content/snapshot';
import { createTagNode, getSelectedText, insertAtom, removeNodes } from './atom-nodes';

export const TopicMarkExtension = createTagNode({
  name: 'topicMark',
  idAttribute: 'topicId',
  textAttribute: 'topicText',
  dataAttribute: 'data-topic-id',
  className: 'topic-mark rounded bg-blue-100 px-1 text-blue-800',
});

export function insertTopic(editor: Editor, topic: TagEntry) {
  insertAtom(editor, 'topicMark', {
    topicId: topic.id,
    topicText: getSelectedText(editor) || topic.text,
  });
}

export function removeTopicMarks(editor: Editor, topicId: string) {
  removeNodes(editor, (node) => node.type.name === 'topicMark' && node.attrs.topicId === topicId);
}
