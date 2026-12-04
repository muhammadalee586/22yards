from allauth.account.forms import default_token_generator
from allauth.account.utils import user_pk_to_url_str
from django.contrib.auth import authenticate, get_user_model
from django.core import mail
from django.core.cache import cache
from rest_framework import status
from rest_framework.test import APITestCase

User = get_user_model()


class PasswordResetTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(
            username='cricketer',
            email='cricketer@22yards.com',
            password='OldPassword123!',
        )

    def test_health_endpoint_ok(self):
        response = self.client.get('/api/health/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.json(), {'status': 'ok'})

    def test_password_reset_request_sends_email_with_frontend_url(self):
        response = self.client.post('/api/auth/password/reset/', {'email': 'cricketer@22yards.com'})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)

        email = mail.outbox[0]
        self.assertIn('cricketer@22yards.com', email.to)
        self.assertIn('/reset-password/confirm?uid=', email.body)
        self.assertIn('&token=', email.body)

    def test_password_reset_confirm_flow(self):
        token = default_token_generator.make_token(self.user)
        uid = user_pk_to_url_str(self.user)

        response = self.client.post(
            '/api/auth/password/reset/confirm/',
            {
                'uid': uid,
                'token': token,
                'new_password1': 'BrandNewPass123!',
                'new_password2': 'BrandNewPass123!',
            },
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsNone(authenticate(username='cricketer', password='OldPassword123!'))
        self.assertIsNotNone(authenticate(username='cricketer', password='BrandNewPass123!'))

    def test_password_reset_confirm_redirect_fallback(self):
        token = 'sample-token-123'
        uid = '2'
        response = self.client.get(f'/password-reset/confirm/{uid}/{token}/')
        self.assertEqual(response.status_code, status.HTTP_302_FOUND)
        self.assertIn('/reset-password/confirm?uid=2&token=sample-token-123', response.url)

    def test_login_with_username_and_email(self):
        res_user = self.client.post(
            '/api/auth/login/',
            {'username': 'cricketer', 'password': 'OldPassword123!'},
        )
        self.assertEqual(res_user.status_code, status.HTTP_200_OK)
        self.assertIn('access', res_user.data)
        self.assertIn('user', res_user.data)

        res_email = self.client.post(
            '/api/auth/login/',
            {'username': 'cricketer@22yards.com', 'password': 'OldPassword123!'},
        )
        self.assertEqual(res_email.status_code, status.HTTP_200_OK)
        self.assertIn('access', res_email.data)
        self.assertEqual(res_email.data['user']['username'], 'cricketer')

    def test_registration_and_login_flow(self):
        reg_res = self.client.post(
            '/api/auth/registration/',
            {
                'username': 'allrounder',
                'email': 'allrounder@22yards.com',
                'password1': 'StrongSecret123!',
                'password2': 'StrongSecret123!',
                'role': 'USER',
            },
        )
        self.assertEqual(reg_res.status_code, status.HTTP_201_CREATED)
        self.assertIn('access', reg_res.data)

        login_res = self.client.post(
            '/api/auth/login/',
            {'username': 'allrounder@22yards.com', 'password': 'StrongSecret123!'},
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)

    def test_cannot_self_register_as_admin(self):
        res = self.client.post(
            '/api/auth/registration/',
            {
                'username': 'attacker',
                'email': 'attacker@22yards.com',
                'password1': 'StrongSecret123!',
                'password2': 'StrongSecret123!',
                'role': 'ADMIN',
            },
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(User.objects.filter(username='attacker').exists())

    def test_user_cannot_escalate_role_via_profile_patch(self):
        self.client.force_authenticate(user=self.user)
        res = self.client.patch(
            '/api/auth/user/',
            {'role': 'ADMIN', 'first_name': 'Updated'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertEqual(self.user.role, User.Role.USER)
        self.assertEqual(self.user.first_name, 'Updated')
