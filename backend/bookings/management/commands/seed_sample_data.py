from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

from bookings.models import Review
from courts.models import Court
from shop.models import Category, Product

User = get_user_model()


class Command(BaseCommand):
    help = 'Seed Pakistani indoor cricket arenas, gear inventory, and sample accounts.'

    def handle(self, *args, **options):
        self.stdout.write('Seeding sample data for 22 Yards...')

        superadmin, sa_created = User.objects.update_or_create(
            username='superadmin',
            defaults={
                'email': 'superadmin@22yards.pk',
                'role': User.Role.ADMIN,
                'is_staff': True,
                'is_superuser': True,
                'phone_number': '03009998887',
                'first_name': 'Imran',
                'last_name': 'Khan',
            },
        )
        if sa_created or not superadmin.password or not superadmin.has_usable_password():
            superadmin.set_password('admin123')
            superadmin.save()

        owner, owner_created = User.objects.update_or_create(
            username='courtowner',
            defaults={
                'email': 'courtowner@22yards.pk',
                'role': User.Role.OWNER,
                'is_staff': False,
                'is_superuser': False,
                'phone_number': '03001234567',
                'first_name': 'Wasim',
                'last_name': 'Akram',
            },
        )
        if owner_created or not owner.password or not owner.has_usable_password():
            owner.set_password('admin123')
            owner.save()

        player, player_created = User.objects.update_or_create(
            username='player2',
            defaults={
                'email': 'player2@22yards.pk',
                'role': User.Role.USER,
                'is_staff': False,
                'is_superuser': False,
                'phone_number': '03119876543',
                'first_name': 'Babar',
                'last_name': 'Azam',
            },
        )
        if player_created or not player.password or not player.has_usable_password():
            player.set_password('admin123')
            player.save()

        courts_data = [
            {
                'name': 'National Arena Indoor Cricket',
                'description': (
                    'Climate-controlled indoor cricket court featuring tournament-grade AstroTurf, '
                    'automated bowling machine, high-lux LED lighting, and pavilion seating.'
                ),
                'address': 'Plot 42, Block 5, Clifton',
                'city': 'Karachi',
                'price_per_hour': Decimal('3500.00'),
                'opening_time': '06:00',
                'closing_time': '02:00',
                'turf_type': 'ASTROTURF',
                'has_ac': True,
                'has_parking': True,
                'average_rating': Decimal('4.90'),
                'total_reviews': 12,
            },
            {
                'name': 'Gaddafi SuperTurf Arena',
                'description': (
                    'Tournament-standard indoor cricket pitch with spring carpet underlay, '
                    'digital scoreboard, speed radar guns, and dugout seating for 20 players.'
                ),
                'address': 'Main Boulevard, Gulberg III',
                'city': 'Lahore',
                'price_per_hour': Decimal('3000.00'),
                'opening_time': '10:00',
                'closing_time': '00:00',
                'turf_type': 'CARPET',
                'has_ac': True,
                'has_parking': True,
                'average_rating': Decimal('4.80'),
                'total_reviews': 8,
            },
            {
                'name': 'Rawal Pitch & Strike Arena',
                'description': (
                    'Floodlit indoor turf offering true bounce, side nets for bowling drills, '
                    'spectator stands, and on-site refreshment zone.'
                ),
                'address': 'Sector F-10/3, Street 14',
                'city': 'Islamabad',
                'price_per_hour': Decimal('2800.00'),
                'opening_time': '07:00',
                'closing_time': '00:00',
                'turf_type': 'ASTROTURF',
                'has_ac': False,
                'has_parking': True,
                'average_rating': Decimal('4.70'),
                'total_reviews': 5,
            },
            {
                'name': 'Defence Champions Indoor Club',
                'description': (
                    'Acoustic-damped indoor cricket venue built for tape-ball and hard-ball leagues '
                    'with HD match recording and player lounge access.'
                ),
                'address': 'Phase 6, DHA',
                'city': 'Karachi',
                'price_per_hour': Decimal('4000.00'),
                'opening_time': '06:00',
                'closing_time': '03:00',
                'turf_type': 'ASTROTURF',
                'has_ac': True,
                'has_parking': True,
                'average_rating': Decimal('5.00'),
                'total_reviews': 19,
            },
        ]

        created_courts = []
        for idx, cd in enumerate(courts_data):
            assigned_owner = superadmin if cd['name'] == 'Defence Champions Indoor Club' else owner
            court, _ = Court.objects.update_or_create(
                name=cd['name'],
                defaults={
                    'owner': assigned_owner,
                    'description': cd['description'],
                    'address': cd['address'],
                    'city': cd['city'],
                    'price_per_hour': cd['price_per_hour'],
                    'opening_time': cd['opening_time'],
                    'closing_time': cd['closing_time'],
                    'turf_type': cd['turf_type'],
                    'has_ac': cd['has_ac'],
                    'has_parking': cd['has_parking'],
                    'average_rating': cd['average_rating'],
                    'total_reviews': cd['total_reviews'],
                },
            )
            created_courts.append(court)

        if created_courts:
            Review.objects.get_or_create(
                user=player,
                court=created_courts[0],
                defaults={
                    'rating': 5,
                    'comment': (
                        'Best turf in Karachi. The lighting has zero blind spots under the high '
                        'ceiling and the AC keeps evening matches comfortable.'
                    ),
                },
            )

        categories = [
            ('Bats', 'cricket-bats', 'Grade 1 English and Kashmir willow cricket bats'),
            ('Balls', 'cricket-balls', 'Leather, seam, and weighted tape cricket balls'),
            ('Protective Gear', 'protective-gear', 'Helmets, pads, batting gloves, and thigh guards'),
            ('Accessories', 'cricket-accessories', 'Grip cones, knocking mallets, and kit bags'),
        ]
        created_cats = {}
        for name, slug, desc in categories:
            cat, _ = Category.objects.get_or_create(
                slug=slug,
                defaults={'name': name, 'description': desc},
            )
            created_cats[slug] = cat

        products_data = [
            {
                'category': created_cats['cricket-bats'],
                'name': 'Kookaburra Ghost Pro English Willow Bat',
                'description': 'Balanced pick-up, generous sweet spot, 8-10 straight grains, pre-knocked.',
                'price': Decimal('28500.00'),
                'stock': 12,
                'image_url': '/gear/english-willow-bat.jpg',
                'is_featured': True,
                'is_available': True,
            },
            {
                'category': created_cats['cricket-balls'],
                'name': 'CA Pro Weighted Tape Balls (Pack of 12)',
                'description': 'High-visibility pressurized tape balls precision-wrapped for fast indoor rebound.',
                'price': Decimal('3600.00'),
                'stock': 40,
                'image_url': '/gear/tape-balls-pack.jpg',
                'is_featured': True,
                'is_available': True,
            },
            {
                'category': created_cats['cricket-balls'],
                'name': 'SG Club Four-Piece Leather Ball (Box of 6)',
                'description': 'Alum-tanned leather with pronounced seam and lasting indoor turf durability.',
                'price': Decimal('5400.00'),
                'stock': 35,
                'image_url': '/gear/match-leather-ball.jpg',
                'is_featured': False,
                'is_available': True,
            },
            {
                'category': created_cats['protective-gear'],
                'name': 'Gray-Nicolls Shockwave Pro Batting Gloves',
                'description': 'Ergonomic multi-flex finger splits with high-density impact foam.',
                'price': Decimal('7200.00'),
                'stock': 20,
                'image_url': '/gear/pro-batting-gloves.jpg',
                'is_featured': False,
                'is_available': True,
            },
            {
                'category': created_cats['protective-gear'],
                'name': 'MRF Genius Grand Edition Batting Pads',
                'description': 'Lightweight high-density cane & EVA dual-wing pads for rapid sprint calls.',
                'price': Decimal('11500.00'),
                'stock': 14,
                'image_url': '/gear/batting-pads.jpg',
                'is_featured': True,
                'is_available': True,
            },
            {
                'category': created_cats['protective-gear'],
                'name': 'Shrey Master Class Air Titanium Helmet',
                'description': 'Ultralight titanium grille, high-impact ABS shell, and micro-ventilation.',
                'price': Decimal('16500.00'),
                'stock': 15,
                'image_url': '/gear/matte-grill-helmet.jpg',
                'is_featured': True,
                'is_available': True,
            },
            {
                'category': created_cats['cricket-accessories'],
                'name': 'ASICS Gel-Peake Pro Indoor Turf Shoes',
                'description': 'Non-marking rubber stud soleplate engineered for AstroTurf grip and ankle lock.',
                'price': Decimal('14800.00'),
                'stock': 18,
                'image_url': '/gear/indoor-turf-shoes.jpg',
                'is_featured': True,
                'is_available': True,
            },
            {
                'category': created_cats['cricket-accessories'],
                'name': '22 Yards Pro Duffle Cricket Kit Bag',
                'description': 'Water-resistant 1000D Cordura kit bag with dual bat sleeves and shoe compartment.',
                'price': Decimal('8900.00'),
                'stock': 25,
                'image_url': '/gear/duffel-kit-bag.jpg',
                'is_featured': True,
                'is_available': True,
            },
        ]

        for pd in products_data:
            Product.objects.update_or_create(
                name=pd['name'],
                defaults={
                    'category': pd['category'],
                    'description': pd['description'],
                    'price': pd['price'],
                    'stock': pd['stock'],
                    'image_url': pd['image_url'],
                    'is_featured': pd['is_featured'],
                    'is_available': pd['is_available'],
                },
            )

        Product.objects.filter(
            name='CA Plus 15000 7-Star Player Edition',
            image_url='',
        ).update(image_url='/gear/english-willow-bat.jpg')

        self.stdout.write(
            self.style.SUCCESS(
                'Successfully seeded sample data:\n'
                '  Super Admin (Courts + Shop): superadmin / superadmin@22yards.pk / admin123\n'
                '  Court Owner (Courts Only):   courtowner / courtowner@22yards.pk / admin123\n'
                '  Player:                      player2    / player2@22yards.pk    / admin123'
            )
        )
