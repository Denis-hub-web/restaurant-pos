export interface RestaurantSettings {
  id: string;
  name: string;
  logo?: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  taxRate?: number;
  currency?: string;
  createdAt: string;
  updatedAt: string;
}

class RestaurantService {
  private static instance: RestaurantService;
  private settings: RestaurantSettings | null = null;

  private constructor() {
    this.loadSettings();
  }

  public static getInstance(): RestaurantService {
    if (!RestaurantService.instance) {
      RestaurantService.instance = new RestaurantService();
    }
    return RestaurantService.instance;
  }

  private loadSettings(): void {
    try {
      const saved = localStorage.getItem('restaurantSettings');
      if (saved) {
        this.settings = JSON.parse(saved);
      } else {
        // Default settings
        this.settings = {
          id: '1',
          name: 'Offline Restaurant POS',
          address: '',
          phone: '',
          email: '',
          website: '',
          taxRate: 0,
          currency: 'TSH',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        this.saveSettings();
      }
    } catch (error) {
      console.error('Error loading restaurant settings:', error);
      this.settings = {
        id: '1',
        name: 'Offline Restaurant POS',
        address: '',
        phone: '',
        email: '',
        website: '',
        taxRate: 0,
        currency: 'TSH',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
    }
  }

  private saveSettings(): void {
    if (this.settings) {
      localStorage.setItem('restaurantSettings', JSON.stringify(this.settings));
    }
  }

  public getSettings(): RestaurantSettings {
    return this.settings || {
      id: '1',
      name: 'Offline Restaurant POS',
      address: '',
      phone: '',
      email: '',
      website: '',
      taxRate: 0,
      currency: 'TSH',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  }

  public updateSettings(updates: Partial<RestaurantSettings>): RestaurantSettings {
    if (!this.settings) {
      this.loadSettings();
    }
    
    this.settings = {
      ...this.settings!,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    
    this.saveSettings();
    return this.settings;
  }

  public getRestaurantName(): string {
    return this.getSettings().name;
  }

  public getLogo(): string | undefined {
    return this.getSettings().logo;
  }

  public getCurrency(): string {
    return this.getSettings().currency || 'TSH';
  }
}

export default RestaurantService;