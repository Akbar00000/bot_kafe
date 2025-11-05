import { Injectable, OnModuleInit } from '@nestjs/common';
import TelegramBot from 'node-telegram-bot-api';

interface Product {
  name: string;
  price: number;
  description: string;
  photo: string;
}

@Injectable()
export class BotService implements OnModuleInit {
  private bot: TelegramBot;
  private readonly TOKEN = '8437744286:AAFBhBMjzcLZm-I_JGC3WLciQgpC5wGdFJU';

  // Foydalanuvchi savatchasi
  private carts: Record<number, any> = {}; 

  async onModuleInit() {
    this.bot = new TelegramBot(this.TOKEN, { polling: true });
    this.bot.deleteWebHook();

    console.log('Hello|FastFood | Dostavka bot ishga tushdi!');

    const MAIN_MENU = {
      reply_markup: {
        keyboard: [
          ['Burgers', 'Pizzas'],
          ['Drinks', 'Savatcha'],
        ],
        resize_keyboard: true,
      },
    };

    const products = {
      burgers: [
        {
          name: 'Cheese Burger',
          price: 25000,
          description: 'Mol go‘shti, pishloq, sabzavotlar, maxsus sous',
          photo: 'https://flaevor.com/wp-content/uploads/2020/09/BaconEggCheeseBurger.jpg',
        },
        {
          name: 'Chicken Burger',
          price: 22000,
          description: 'Tovuq go‘shti, pishloq, sous, pomidor va salat bargi',
          photo: 'https://images.immediate.co.uk/production/volatile/sites/30/2025/04/Crispiest-buttermilk-fried-chicken-burgers-90854e5.jpg',
        },
      ],
      pizzas: [
        {
          name: 'Pepperoni Pizza',
          price: 45000,
          description: 'Kolbasa, pishloq, pomidor sousi va zaytunlar',
          photo: 'https://cdn.uengage.io/uploads/5/image-579987-1715686804.png',
        },
        {
          name: 'BBQ Chicken Pizza',
          price: 48000,
          description: 'Tovuq go‘shti, BBQ sousi, pishloq va piyoz',
          photo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTHInimZAP820zSqDfO0p0IPV3HGth3VpJE-w&s',
        },
      ],
      drinks: [
        {
          name: 'Coca-Cola 0.5L',
          price: 8000,
          description: 'Sovuq gazlangan ichimlik',
          photo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRETMrUR_p_CvjVOEt6fk5vPy8H6QWs9L9pTw&s',
        },
        {
          name: 'Lipton 0.5L',
          price: 8000,
          description: 'Apelsin ta’mli ichimlik',
          photo: 'https://paykar.shop/upload/iblock/e7f/fg8rbvh9vh2xqltvdznqyti3h8h18id6.jpg',
        },
      ],
    };

    // start
    this.bot.onText(/\/start/, (msg) => {
      const chatId = msg.chat.id;
      const firstName = msg.from?.first_name || 'Foydalanuvchi';
      this.bot.sendMessage(chatId, `Salom, ${firstName}! Hello|FastFood | Dostavka botiga xush kelibsiz!`);

      // savatcha 
      this.carts[chatId] = { items: [], contact: null, location: null };

      // Kontakt 
      this.bot.sendMessage(chatId, 'Iltimos, kontakt raqamingizni yuboring.', {
        reply_markup: {
          keyboard: [[{ text: '📱 Kontaktni yuborish', request_contact: true }]],
          resize_keyboard: true,
          one_time_keyboard: true,
        },
      });
    });

    //  Kontakt
    this.bot.on('contact', (msg) => {
      const chatId = msg.chat.id;
      this.carts[chatId].contact = msg.contact?.phone_number;
      this.bot.sendMessage(chatId, 'Rahmat! Endi joylashuvingizni yuboring.', {
        reply_markup: {
          keyboard: [[{ text: '📍 Geolokatsiyani yuborish', request_location: true }]],
          resize_keyboard: true,
          one_time_keyboard: true,
        },
      });
    });

    //  Geolokatsiya
    this.bot.on('location', (msg) => {
      const chatId = msg.chat.id;
      this.carts[chatId].location = msg.location;
      this.bot.sendMessage(chatId, 'Joylashuvingiz olindi! Endi menyudan tanlang:', MAIN_MENU);
    });

    //  Menyu
    this.bot.on('message', (msg) => {
      const chatId = msg.chat.id;
      const text = msg.text;

      if (text === 'Burgers') this.sendCategory(chatId, products.burgers);
      else if (text === 'Pizzas') this.sendCategory(chatId, products.pizzas);
      else if (text === 'Drinks') this.sendCategory(chatId, products.drinks);
      else if (text === 'Savatcha') this.showCart(chatId);
    });

    //  Buyurtma 
    this.bot.on('callback_query', (query) => {
      const chatId = query.message.chat.id;
      const productName = query.data;

      if (productName === 'tasdiqlash') {
        this.bot.sendMessage(chatId, 'Sizning buyurtmangiz qabul qilindi va tayyorlanmoqda.');
        this.carts[chatId].items = [];
      } else {
        const allProducts = [...products.burgers, ...products.pizzas, ...products.drinks];
        const product = allProducts.find(p => p.name === productName);
        if (product) {
          this.carts[chatId].items.push(product);
          this.bot.sendMessage(chatId, `"${product.name}" savatchaga qo'shildi.`);
        }
      }
      this.bot.answerCallbackQuery(query.id);
    });
  }

  private sendCategory(chatId: number, items: Product[]) {
    for (const item of items) {
      this.bot.sendPhoto(chatId, item.photo, {
        caption: `<b>${item.name}</b>\nNarxi: ${item.price} so‘m\nTarkibi: ${item.description}`,
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [[{ text: 'Savatchaga koshish', callback_data: item.name }]],
        },
      });
    }
  }

  private showCart(chatId: number) {
    const cart = this.carts[chatId];
    if (!cart || cart.items.length === 0) {
      this.bot.sendMessage(chatId, 'Savatcha bo‘sh.');
      return;
    }

    let message = 'Sizning savatchingiz:\n\n';
    let total = 0;
    cart.items.forEach((item, i) => {
      message += `${i + 1}. ${item.name} - ${item.price} so‘m\n`;
      total += item.price;
    });
    message += `\nUmumiy summa: ${total} so‘m`;

    this.bot.sendMessage(chatId, message, {
      reply_markup: {
        inline_keyboard: [[{ text: 'Buyurtmani tasdiqlash', callback_data: 'tasdiqlash' }]],
      },
    });
  }
}
