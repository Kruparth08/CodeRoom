import { Router } from 'express';
import { nanoid } from 'nanoid';
import {
  createRoom,
  deleteRoomByIdAndOwner,
  findRoomById,
  isRoomHost,
  listRoomsByOwner,
  updateRoomById,
} from '../repositories/roomRepository.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { closeRoomInSocket } from '../socket/collabSocket.js';

const router = Router();

const STARTER_CODE = {
  javascript: `// Welcome to the Collaborative Coding Room!
// Write your solution below and click "Run Code" (coming in Step 3).

function twoSum(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const complement = target - nums[i];
    if (seen.has(complement)) {
      return [seen.get(complement), i];
    }
    seen.set(nums[i], i);
  }
  return [];
}

console.log(twoSum([2, 7, 11, 15], 9));
`,
  typescript: `function greet(name: string): string {
  return \`Hello, \${name}!\`;
}

console.log(greet('Interviewer'));
`,
  python: `def two_sum(nums, target):
    seen = {}
    for i, num in enumerate(nums):
        complement = target - num
        if complement in seen:
            return [seen[complement], i]
        seen[num] = i
    return []

print(two_sum([2, 7, 11, 15], 9))
`,
  cpp: `#include <iostream>
using namespace std;

int main() {
    cout << "Hello from C++!" << endl;
    return 0;
}
`,
  java: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello from Java!");
    }
}
`,
};

const ALLOWED_LANGUAGES = new Set(Object.keys(STARTER_CODE));

router.get('/', requireAuth, async (req, res) => {
  try {
    const rooms = await listRoomsByOwner(req.user.id);
    return res.json({ rooms });
  } catch (error) {
    console.error('[Rooms] Error listing rooms:', error);
    return res.status(500).json({ error: 'Failed to list rooms' });
  }
});

router.post('/', optionalAuth, async (req, res) => {
  try {
    const { title, language = 'javascript', createdBy } = req.body || {};

    if (!ALLOWED_LANGUAGES.has(language)) {
      return res.status(400).json({ error: `Unsupported language: ${language}` });
    }

    const roomId = nanoid(8);
    const hostToken = nanoid(24);
    const room = await createRoom({
      roomId,
      title: title?.trim() || 'Technical Interview Room',
      language,
      code: STARTER_CODE[language],
      createdBy: createdBy?.trim() || req.user?.name || 'Host',
      ownerId: req.user?.id || null,
      hostToken,
      isClosed: false,
      closedAt: null,
    });

    return res.status(201).json({ room, hostToken });
  } catch (error) {
    console.error('[Rooms] Error creating room:', error);
    return res.status(500).json({ error: 'Failed to create room' });
  }
});

router.get('/:roomId', optionalAuth, async (req, res) => {
  try {
    const room = await findRoomById(req.params.roomId);
    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }

    const hostToken = req.headers['x-host-token'];
    const isHost = await isRoomHost(req.params.roomId, {
      userId: req.user?.id,
      hostToken: typeof hostToken === 'string' ? hostToken : undefined,
    });

    return res.json({ room, isHost });
  } catch (error) {
    console.error('[Rooms] Error fetching room:', error);
    return res.status(500).json({ error: 'Failed to fetch room' });
  }
});

router.post('/:roomId/close', optionalAuth, async (req, res) => {
  try {
    const room = await findRoomById(req.params.roomId);
    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }

    const headerToken = req.headers['x-host-token'];
    const hostToken =
      typeof headerToken === 'string' ? headerToken : req.body?.hostToken;

    const authorized = await isRoomHost(req.params.roomId, {
      userId: req.user?.id,
      hostToken,
    });

    if (!authorized) {
      return res
        .status(403)
        .json({ error: 'Only the room creator can close this room' });
    }

    const updated = await updateRoomById(req.params.roomId, {
      isClosed: true,
      closedAt: new Date(),
    });
    await closeRoomInSocket(req.params.roomId);

    return res.json({ room: updated });
  } catch (error) {
    console.error('[Rooms] Error closing room:', error);
    return res.status(500).json({ error: 'Failed to close room' });
  }
});

router.patch('/:roomId', async (req, res) => {
  try {
    const { language, code, title } = req.body || {};
    const updates = {};

    if (language !== undefined) {
      if (!ALLOWED_LANGUAGES.has(language)) {
        return res.status(400).json({ error: `Unsupported language: ${language}` });
      }
      updates.language = language;
    }

    if (code !== undefined) {
      if (typeof code !== 'string') {
        return res.status(400).json({ error: 'Code must be a string' });
      }
      updates.code = code;
    }

    if (title !== undefined && typeof title === 'string') {
      updates.title = title.trim() || 'Technical Interview Room';
    }

    const updated = await updateRoomById(req.params.roomId, updates);
    if (!updated) {
      return res.status(404).json({ error: 'Room not found' });
    }

    return res.json({ room: updated });
  } catch (error) {
    console.error('[Rooms] Error updating room:', error);
    return res.status(500).json({ error: 'Failed to update room' });
  }
});

router.delete('/:roomId', requireAuth, async (req, res) => {
  try {
    const deleted = await deleteRoomByIdAndOwner(req.params.roomId, req.user.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Room not found or not owned by user' });
    }
    return res.json({ deleted: true });
  } catch (error) {
    console.error('[Rooms] Error deleting room:', error);
    return res.status(500).json({ error: 'Failed to delete room' });
  }
});

export default router;
