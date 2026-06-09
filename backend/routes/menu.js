const express = require('express');
const db = require('../utils/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Get all menu items
router.get('/', async (req, res) => {
  try {
    const menuItems = await db.getMenuItems();
    res.json({
      success: true,
      data: menuItems
    });
  } catch (error) {
    console.error('Get menu items error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get menu item by ID
router.get('/:id', async (req, res) => {
  try {
    const menuItems = await db.getMenuItems();
    const item = menuItems.find(item => item.id === parseInt(req.params.id));
    
    if (!item) {
      return res.status(404).json({ error: 'Menu item not found' });
    }

    res.json({
      success: true,
      data: item
    });
  } catch (error) {
    console.error('Get menu item error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new menu item (admin only)
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, price, category, description, isAvailable, popularity, preparationTime } = req.body;

    if (!name || !price || !category) {
      return res.status(400).json({ error: 'Name, price, and category are required' });
    }

    const newItem = await db.addMenuItem({
      name,
      price: parseFloat(price),
      category,
      description: description || '',
      isAvailable: isAvailable !== undefined ? isAvailable : true,
      popularity: popularity || 50,
      preparationTime: preparationTime || 15
    });

    res.status(201).json({
      success: true,
      message: 'Menu item created successfully',
      data: newItem
    });
  } catch (error) {
    console.error('Create menu item error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update menu item (admin only)
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const updates = req.body;

    const updatedItem = await db.updateMenuItem(id, updates);

    if (!updatedItem) {
      return res.status(404).json({ error: 'Menu item not found' });
    }

    res.json({
      success: true,
      message: 'Menu item updated successfully',
      data: updatedItem
    });
  } catch (error) {
    console.error('Update menu item error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete menu item (admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const deleted = await db.deleteMenuItem(id);

    if (!deleted) {
      return res.status(404).json({ error: 'Menu item not found' });
    }

    res.json({
      success: true,
      message: 'Menu item deleted successfully'
    });
  } catch (error) {
    console.error('Delete menu item error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Toggle menu item availability (admin only)
router.patch('/:id/toggle', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const menuItems = await db.getMenuItems();
    const item = menuItems.find(item => item.id === id);

    if (!item) {
      return res.status(404).json({ error: 'Menu item not found' });
    }

    const updatedItem = await db.updateMenuItem(id, { isAvailable: !item.isAvailable });

    res.json({
      success: true,
      message: `Menu item ${updatedItem.isAvailable ? 'enabled' : 'disabled'} successfully`,
      data: updatedItem
    });
  } catch (error) {
    console.error('Toggle menu item error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;






