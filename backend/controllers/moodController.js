const { Mood_Entry, Mood_Types } = require('../models');
const { Op } = require('sequelize');

const normalizeMoodLabel = (label) => {
    const text = String(label ?? '').trim();
    if (!text) return null;
    const lower = text.toLowerCase();
    if (lower === 'happy') return 'Excited';
    if (lower === 'excited') return 'Excited';
    if (['calm', 'sad', 'angry', 'stressed'].includes(lower)) {
        return `${lower.charAt(0).toUpperCase()}${lower.slice(1)}`;
    }
    return text;
};

const saveMood = async (req, res) => {
    try {
        const { mood } = req.body;
        const userId = req.user.id;
        const today = new Date();
        const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
        const normalizedMood = normalizeMoodLabel(mood);

        // Check if entry already exists for today
        let moodEntry = await Mood_Entry.findOne({
            where: {
                userId,
                date: {
                    [Op.gte]: startOfDay,
                    [Op.lt]: endOfDay
                }
            }
        });

        if (!moodEntry) {
            moodEntry = await Mood_Entry.create({ userId, date: startOfDay });
        }

        // Update or create mood type
        await Mood_Types.upsert({
            moodEntryId: moodEntry.id,
            label: normalizedMood
        });

        res.json({ success: true, moodEntry });
    } catch (error) {
        console.error('Error saving mood:', error);
        res.status(500).json({ error: 'An error occurred while saving mood.' });
    }
};

const getMood = async (req, res) => {
    try {
        const userId = req.user.id;
        const today = new Date();
        const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

        const moodEntry = await Mood_Entry.findOne({
            where: {
                userId,
                date: {
                    [Op.gte]: startOfDay,
                    [Op.lt]: endOfDay
                }
            },
            include: [{ model: Mood_Types }]
        });

        if (moodEntry && moodEntry.Mood_Types && moodEntry.Mood_Types.length > 0) {
            res.json({ mood: normalizeMoodLabel(moodEntry.Mood_Types[0].label) });
        } else {
            res.json({ mood: null });
        }
    } catch (error) {
        console.error('Error fetching mood:', error);
        res.status(500).json({ error: 'An error occurred while fetching mood.' });
    }
};

const getMoodHistory = async (req, res) => {
    try {
        const userId = req.user.id;

        const moodEntries = await Mood_Entry.findAll({
            where: { userId },
            include: [{ model: Mood_Types }],
            order: [['date', 'DESC']]
        });

        const formatted = moodEntries.map(entry => {
            const localDate = new Date(entry.date);
            const date = `${localDate.getFullYear()}-${String(localDate.getMonth() + 1).padStart(2, '0')}-${String(localDate.getDate()).padStart(2, '0')}`;
            return {
                date,
                mood: normalizeMoodLabel(entry.Mood_Types[0]?.label || null)
            };
        });

        res.json(formatted);
    } catch (error) {
        console.error('Error fetching mood history:', error);
        res.status(500).json({ error: 'Failed to fetch mood history' });
    }
};


module.exports = {
    saveMood,
    getMood,
    getMoodHistory
};