
import json
import logging
from urllib.error import HTTPError, URLError
from urllib.request import Request as URLRequest, urlopen

from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from django.conf import settings

from .assistant_knowledge import build_system_prompt, find_best_knowledge_match
from .models import Notification
from .serializers import NotificationSerializer, ProfileSerializer, RegisterSerializer


logger = logging.getLogger(__name__)


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        return Response(
            {
                "message": (
                    "Vehicle owner account registered successfully!"
                    if user.role == "OWNER"
                    else "Customer account registered successfully!"
                ),
                "user": {
                    "id": user.id,
                    "username": user.username,
                    "email": user.email,
                    "role": user.role,
                },
            },
            status=status.HTTP_201_CREATED,
        )


class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = ProfileSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return self.request.user


class NotificationListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        notifications = Notification.objects.filter(user=request.user)[:100]
        serializer = NotificationSerializer(notifications, many=True)
        unread_count = Notification.objects.filter(user=request.user, is_read=False).count()
        return Response({
            "notifications": serializer.data,
            "unread_count": unread_count,
        })


class NotificationMarkReadView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        notification = Notification.objects.filter(pk=pk, user=request.user).first()
        if not notification:
            return Response({"detail": "Notification not found."}, status=status.HTTP_404_NOT_FOUND)
        notification.is_read = True
        notification.save(update_fields=["is_read"])
        return Response(NotificationSerializer(notification).data)


class NotificationMarkAllReadView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return Response({"message": "All notifications marked as read."})


class AssistantChatView(APIView):
    permission_classes = [AllowAny]
    max_messages = 12
    max_message_length = 2000

    def post(self, request):
        if not isinstance(request.data, dict):
            return Response(
                {"detail": "Send chat messages in a JSON object."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        messages = request.data.get("messages")
        if not isinstance(messages, list) or not 1 <= len(messages) <= self.max_messages:
            return Response(
                {"detail": f"Send between 1 and {self.max_messages} chat messages."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        conversation = []
        for message in messages:
            if not isinstance(message, dict) or message.get("role") not in ("user", "assistant"):
                return Response(
                    {"detail": "Each message must have a user or assistant role."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            content = message.get("content")
            if not isinstance(content, str) or not content.strip() or len(content) > self.max_message_length:
                return Response(
                    {"detail": f"Messages must contain 1 to {self.max_message_length} characters."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            conversation.append({"role": message["role"], "content": content.strip()})

        if conversation[-1]["role"] != "user":
            return Response(
                {"detail": "The last message must be from you."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        last_user_query = conversation[-1]["content"]
        user_role = getattr(request.user, "role", "guest").lower() if request.user and request.user.is_authenticated else "guest"

        # If OPENAI_API_KEY is not configured, reply using ConstructGo trained domain knowledge
        if not getattr(settings, "OPENAI_API_KEY", ""):
            trained_reply = find_best_knowledge_match(last_user_query, user_role, conversation=conversation)
            return Response({"reply": trained_reply})

        payload = {
            "model": getattr(settings, "OPENAI_MODEL", "gpt-4.1-mini"),
            "store": False,
            "max_output_tokens": 600,
            "instructions": build_system_prompt(user_role),
            "input": conversation,
        }
        api_request = URLRequest(
            "https://api.openai.com/v1/responses",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {settings.OPENAI_API_KEY}",
                "Content-Type": "application/json",
            },
            method="POST",
        )

        try:
            with urlopen(api_request, timeout=15) as api_response:
                result = json.loads(api_response.read())
                reply = result.get("output_text", "")
                if not reply:
                    reply = "".join(
                        content.get("text", "")
                        for item in result.get("output", [])
                        if isinstance(item, dict) and item.get("type") == "message"
                        for content in item.get("content", [])
                        if isinstance(content, dict) and content.get("type") == "output_text"
                    )
                if isinstance(reply, str) and reply.strip():
                    return Response({"reply": reply.strip()})
        except Exception as error:
            logger.warning("OpenAI assistant call failed: %s; falling back to ConstructGo trained data.", error)

        # Seamless fallback to ConstructGo trained data if OpenAI is unavailable
        fallback_reply = find_best_knowledge_match(last_user_query, user_role, conversation=conversation)
        return Response({"reply": fallback_reply})
